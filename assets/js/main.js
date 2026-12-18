/* =========================================================
   DA-RI DINING — Main Script
   ========================================================= */

/* ---------------------------------------------------------
   KONFIGURASI: tempel URL Web App Google Apps Script di sini.
   Contoh: "https://script.google.com/macros/s/AKfycb.../exec"
   Lihat panduan di folder google-apps-script/PANDUAN-SETUP.md
   --------------------------------------------------------- */
var APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwWFgcuWq4crZ00B-6HQIU2xGUERCknshrkZ91mB_B0juFo_6r5FulEFH3fbj7-b7tO/exec";

/* Ukuran maksimal file bukti bayar (dalam MB) */
var MAX_FILE_MB = 5;

document.addEventListener("DOMContentLoaded", function () {
  /* ---------- Menu mobile ---------- */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.querySelector(".site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      nav.classList.toggle("open");
    });
  }

  /* ---------- Form reservation ---------- */
  var form = document.getElementById("reservation-form");
  if (!form) return;

  var otherCheck = document.getElementById("diet-others");
  var otherField = document.getElementById("field-other");
  var otherInput = document.getElementById("diet-others-note");
  var fileInput = document.getElementById("payment-proof");
  var uploadName = document.getElementById("upload-name");
  var preview = document.getElementById("upload-preview");
  var errorBox = document.getElementById("form-error");
  var errorText = document.getElementById("form-error-text");
  var successBox = document.getElementById("success-box");
  var summary = document.getElementById("success-summary");
  var submitBtn = form.querySelector('button[type="submit"]');
  var submitLabel = submitBtn ? submitBtn.textContent : "Confirm Reservation";
  var phoneInput = document.getElementById("phone");

  /* Nomor Indonesia: awalan 0 total 10-13 angka, atau awalan +62/62 total 11-15 angka. */
  function isValidPhone(value) {
    var raw = String(value || "").replace(/[\s\-().]/g, "");
    if (!/^\+?[0-9]+$/.test(raw)) return false;
    var digits = raw.replace(/\D/g, "");
    if (digits.indexOf("62") === 0) return digits.length >= 11 && digits.length <= 15;
    if (digits.indexOf("0") === 0) return digits.length >= 10 && digits.length <= 13;
    return false;
  }

  /* Tampilkan input "Others" saat dicentang */
  if (otherCheck && otherField) {
    otherCheck.addEventListener("change", function () {
      otherField.classList.toggle("show", otherCheck.checked);
      if (!otherCheck.checked && otherInput) otherInput.value = "";
    });
  }

  /* Tampilkan nama file + preview gambar */
  if (fileInput) {
    fileInput.addEventListener("change", function () {
      var file = fileInput.files && fileInput.files[0];
      if (preview) {
        preview.classList.remove("show");
        preview.removeAttribute("src");
      }
      if (!file) {
        if (uploadName) uploadName.textContent = "";
        return;
      }
      if (uploadName) uploadName.textContent = file.name;
      if (preview && file.type.indexOf("image/") === 0) {
        var reader = new FileReader();
        reader.onload = function (e) {
          preview.src = e.target.result;
          preview.classList.add("show");
        };
        reader.readAsDataURL(file);
      }
    });
  }

  function showError(message) {
    if (!errorBox || !errorText) return;
    errorText.textContent = message;
    errorBox.classList.add("show");
  }

  function hideError() {
    if (errorBox) errorBox.classList.remove("show");
  }

  function setLoading(isLoading) {
    if (!submitBtn) return;
    submitBtn.disabled = isLoading;
    submitBtn.textContent = isLoading ? "Sending..." : submitLabel;
  }

  /* Baca file jadi base64 (tanpa awalan data:...) */
  function readFileAsBase64(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var result = String(reader.result || "");
        resolve(result.indexOf(",") !== -1 ? result.split(",")[1] : result);
      };
      reader.onerror = function () {
        reject(new Error("Could not read the payment proof file."));
      };
      reader.readAsDataURL(file);
    });
  }

  /* Kirim data ke Google Apps Script.
     Content-Type text/plain dipakai supaya browser tidak memblokir
     permintaan sebagai CORS preflight. Apps Script tetap membaca
     isi body sebagai JSON. */
  function sendReservation(payload) {
    return fetch(APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      redirect: "follow"
    })
      .then(function (res) { return res.text(); })
      .then(function (text) {
        var data;
        try {
          data = JSON.parse(text);
        } catch (e) {
          throw new Error("Unexpected response from the server.");
        }
        if (!data.ok) {
          throw new Error(data.error || "Reservation could not be saved.");
        }
        return data;
      });
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    hideError();

    var name = form.querySelector("#full-name").value.trim();
    var phone = phoneInput ? phoneInput.value.trim() : "";
    var pax = form.querySelector("#pax").value.trim();
    var children = form.querySelector('input[name="children"]:checked');
    var diets = Array.prototype.slice
      .call(form.querySelectorAll('input[name="dietary"]:checked'))
      .map(function (el) { return el.value; });
    var share = form.querySelector('input[name="sharing"]:checked');
    var file = fileInput && fileInput.files && fileInput.files[0];

    if (!name) return showError("Please enter your name.");
    if (!phone) return showError("Please enter your phone / WhatsApp number.");
    if (!isValidPhone(phone)) {
      return showError("Please enter a valid phone / WhatsApp number (10-13 digits, or +62 with up to 15 digits).");
    }
    if (!pax || Number(pax) < 1) return showError("Please enter the number of pax (minimum 1).");
    if (!children) return showError("Please choose whether you are bringing children under 10.");
    if (diets.length === 0) return showError("Please choose at least one dietary option.");
    if (diets.indexOf("Others") !== -1 && !otherInput.value.trim()) {
      return showError("Please describe your dietary needs in the Others field.");
    }
    if (!share) return showError("Please choose a sharing table preference.");
    if (!file) return showError("Please upload your payment proof.");
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      return showError("Your payment proof file is too large. Maximum size is " + MAX_FILE_MB + " MB.");
    }

    if (!APPS_SCRIPT_URL) {
      return showError("The reservation form is not connected yet. Please contact DA-RI Dining.");
    }

    /* Susun ringkasan */
    var dietText = diets.map(function (d) {
      if (d === "Others") return "Others: " + otherInput.value.trim();
      return d;
    }).join(", ");

    var rows = [
      ["Name", name],
      ["Phone / WhatsApp", phone],
      ["Number of Pax", pax],
      ["Children Under 10", children.value],
      ["Dietary", dietText],
      ["Sharing Table", share.value],
      ["Payment Proof", file.name]
    ];

    /* Kirim ke server */
    setLoading(true);
    readFileAsBase64(file)
      .then(function (base64) {
        return sendReservation({
          name: name,
          phone: phone,
          pax: pax,
          children: children.value,
          dietary: dietText,
          sharing: share.value,
          fileName: file.name,
          fileType: file.type || "application/octet-stream",
          fileData: base64
        });
      })
      .then(function () {
        summary.innerHTML = "";
        rows.forEach(function (row) {
          var div = document.createElement("div");
          div.className = "summary-row";
          var label = document.createElement("span");
          label.textContent = row[0];
          var value = document.createElement("span");
          value.textContent = row[1];
          div.appendChild(label);
          div.appendChild(value);
          summary.appendChild(div);
        });

        /* Simpan data terakhir di browser (hanya untuk kenyamanan) */
        try {
          localStorage.setItem("dari_reservation", JSON.stringify({
            name: name, phone: phone, pax: pax, children: children.value, dietary: dietText,
            sharing: share.value, paymentProof: file.name,
            savedAt: new Date().toISOString()
          }));
        } catch (e) { /* abaikan jika localStorage tidak tersedia */ }

        form.style.display = "none";
        successBox.classList.add("show");
        successBox.scrollIntoView({ behavior: "smooth", block: "center" });
      })
      .catch(function (err) {
        setLoading(false);
        showError((err && err.message) || "Something went wrong. Please try again.");
      });
  });
});
