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

/* Reservasi: maksimal pax per meja dan pilihan main course */
var MAX_PAX = 5;
var MAIN_COURSE_OPTIONS = ["Beef", "Seafood", "Vegetarian"];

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
  var paxInput = document.getElementById("pax");
  var paxMenuList = document.getElementById("pax-menu-list");
  var paxMenuEmpty = document.getElementById("pax-menu-empty");

  /* Nomor Indonesia: awalan 0 total 10-13 angka, atau awalan +62/62 total 11-15 angka. */
  function isValidPhone(value) {
    var raw = String(value || "").replace(/[\s\-().]/g, "");
    if (!/^\+?[0-9]+$/.test(raw)) return false;
    var digits = raw.replace(/\D/g, "");
    if (digits.indexOf("62") === 0) return digits.length >= 11 && digits.length <= 15;
    if (digits.indexOf("0") === 0) return digits.length >= 10 && digits.length <= 13;
    return false;
  }

  /* ---------- Pilihan main course per pax ---------- */
  function getSelectedCourses() {
    var selected = {};
    if (!paxMenuList) return selected;
    Array.prototype.forEach.call(
      paxMenuList.querySelectorAll('input[type="radio"]:checked'),
      function (input) { selected[input.name] = input.value; }
    );
    return selected;
  }

  function getOpenPax() {
    var open = {};
    if (!paxMenuList) return open;
    Array.prototype.forEach.call(
      paxMenuList.querySelectorAll(".pax-menu-toggle"),
      function (btn) {
        open[btn.getAttribute("data-pax")] = btn.getAttribute("aria-expanded") === "true";
      }
    );
    return open;
  }

  function renderPaxMenus() {
    if (!paxMenuList || !paxMenuEmpty) return;

    var previous = getSelectedCourses();
    var openPax = getOpenPax();
    var raw = paxInput ? paxInput.value.trim() : "";
    var count = /^\d+$/.test(raw) ? Number(raw) : 0;
    paxMenuList.innerHTML = "";

    if (count < 1) {
      paxMenuEmpty.textContent = "Enter the number of pax above to choose each guest's main course.";
      paxMenuEmpty.classList.remove("warn");
      paxMenuEmpty.style.display = "";
      return;
    }

    if (count > MAX_PAX) {
      paxMenuEmpty.textContent = "Maximum " + MAX_PAX + " guests per table. Please enter " + MAX_PAX + " or fewer.";
      paxMenuEmpty.classList.add("warn");
      paxMenuEmpty.style.display = "";
      return;
    }

    paxMenuEmpty.style.display = "none";

    for (var i = 1; i <= count; i++) {
      var fieldName = "main_course_" + i;
      var isOpen = openPax[i] === true;

      var item = document.createElement("div");
      item.className = "pax-menu-item";

      var toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "pax-menu-toggle";
      toggle.setAttribute("data-pax", i);
      toggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
      toggle.setAttribute("aria-controls", "pax-panel-" + i);

      var left = document.createElement("span");
      left.className = "pax-menu-toggle-left";
      var nameEl = document.createElement("span");
      nameEl.className = "pax-menu-name";
      nameEl.textContent = "Pax " + i;
      var required = document.createElement("span");
      required.className = "required";
      required.textContent = " *";
      required.setAttribute("aria-hidden", "true");
      nameEl.appendChild(required);
      var valueEl = document.createElement("span");
      valueEl.className = "pax-menu-value";
      valueEl.textContent = previous[fieldName] || "Choose main course";
      left.appendChild(nameEl);
      left.appendChild(valueEl);
      if (previous[fieldName]) item.classList.add("has-selection");

      var chevron = document.createElement("span");
      chevron.className = "pax-menu-chevron";
      chevron.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

      toggle.appendChild(left);
      toggle.appendChild(chevron);
      item.appendChild(toggle);

      var panel = document.createElement("div");
      panel.className = "pax-menu-panel";
      panel.id = "pax-panel-" + i;
      panel.hidden = !isOpen;

      var options = document.createElement("div");
      options.className = "options pax-menu-options";
      options.setAttribute("role", "radiogroup");
      options.setAttribute("aria-label", "Main course for Pax " + i);

      MAIN_COURSE_OPTIONS.forEach(function (course) {
        var label = document.createElement("label");
        label.className = "option";
        var input = document.createElement("input");
        input.type = "radio";
        input.name = fieldName;
        input.value = course;
        input.id = fieldName + "_" + course.toLowerCase();
        if (previous[fieldName] === course) input.checked = true;
        label.appendChild(input);
        label.appendChild(document.createTextNode(" " + course));
        options.appendChild(label);
      });

      panel.appendChild(options);
      item.appendChild(panel);

      paxMenuList.appendChild(item);
    }
  }

  if (paxInput) {
    paxInput.addEventListener("input", renderPaxMenus);
    paxInput.addEventListener("change", renderPaxMenus);
    renderPaxMenus();
  }

  if (paxMenuList) {
    paxMenuList.addEventListener("click", function (event) {
      var btn = event.target.closest(".pax-menu-toggle");
      if (!btn || !paxMenuList.contains(btn)) return;
      var item = btn.closest(".pax-menu-item");
      var panel = item && item.querySelector(".pax-menu-panel");
      if (!panel) return;
      var expanded = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", expanded ? "false" : "true");
      panel.hidden = expanded;
    });

    paxMenuList.addEventListener("change", function (event) {
      var input = event.target;
      if (!input || input.type !== "radio" || input.name.indexOf("main_course_") !== 0) return;
      var item = input.closest(".pax-menu-item");
      if (!item) return;
      var valueEl = item.querySelector(".pax-menu-value");
      if (valueEl) valueEl.textContent = input.value;
      item.classList.add("has-selection");
      item.classList.remove("missing");
    });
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
    if (!pax || !/^\d+$/.test(pax) || Number(pax) < 1) {
      return showError("Please enter the number of pax (minimum 1).");
    }
    if (Number(pax) > MAX_PAX) {
      return showError("Maximum " + MAX_PAX + " guests per table.");
    }
    var paxCount = Number(pax);
    var mainCourses = [];
    for (var i = 1; i <= paxCount; i++) {
      var chosenCourse = form.querySelector('input[name="main_course_' + i + '"]:checked');
      if (!chosenCourse) {
        var missingItem = form.querySelectorAll(".pax-menu-item")[i - 1];
        if (missingItem) {
          var missingToggle = missingItem.querySelector(".pax-menu-toggle");
          var missingPanel = missingItem.querySelector(".pax-menu-panel");
          if (missingToggle && missingPanel) {
            missingToggle.setAttribute("aria-expanded", "true");
            missingPanel.hidden = false;
          }
          missingItem.classList.add("missing");
        }
        return showError("Please choose a main course for Pax " + i + ".");
      }
      mainCourses.push(chosenCourse.value);
    }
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
      ["Number of Pax", pax]
    ];
    mainCourses.forEach(function (course, index) {
      rows.push(["Pax " + (index + 1) + " Main Course", course]);
    });
    rows = rows.concat([
      ["Children Under 10", children.value],
      ["Dietary", dietText],
      ["Sharing Table", share.value],
      ["Payment Proof", file.name]
    ]);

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
          mainCourses: mainCourses,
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
            name: name, phone: phone, pax: pax, mainCourses: mainCourses,
            children: children.value, dietary: dietText,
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
