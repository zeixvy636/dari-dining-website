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

/* Reservasi: pilihan menu per pax */
var MAIN_COURSE_OPTIONS = [
  { name: "Galbi Style-Steak", type: "Beef" },
  { name: "Jjampong Seafood Mosaic", type: "Seafood" },
  { name: "Galbi Style-King Oyster Mushroom", type: "Vegetarian" }
];
var DESSERT_OPTIONS = [
  { name: "Corn Chijeu Entremet", meta: "" },
  { name: "Pulut Injeolmi Panna Cotta", meta: "" }
];

/* ---------- Animasi muncul dan keluar saat scroll (dua arah) ---------- */
(function initScrollReveal() {
  if (!("IntersectionObserver" in window)) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var groups = [
    { selector: ".hero-content > *", type: "up", stagger: 110 },
    { selector: ".about-photo", type: "left" },
    { selector: ".about-text > *", type: "up", stagger: 80 },
    { selector: ".menu .eyebrow, .menu-heading", type: "up", stagger: 100 },
    { selector: ".menu-card", type: "scale", delay: 60 },
    { selector: ".menu-card-head, .menu-course-block, .menu-price", type: "up", stagger: 70, delay: 120 },
    { selector: ".menu-legend", type: "up", delay: 60 },
    { selector: ".cta-inner > *", type: "up", stagger: 90 },
    { selector: ".reserve-hero-inner > *", type: "up", stagger: 110 },
    { selector: ".event-info", type: "up", delay: 80 },
    { selector: ".form-card", type: "up", delay: 140 },
    { selector: ".connect-inner > *", type: "up", stagger: 90 }
  ];

  var elements = [];
  groups.forEach(function (group) {
    Array.prototype.forEach.call(document.querySelectorAll(group.selector), function (el, index) {
      var delay = (group.delay || 0) + index * (group.stagger || 0);
      el.setAttribute("data-reveal", group.type || "up");
      el.style.setProperty("--reveal-delay", delay + "ms");
      elements.push(el);
    });
  });
  if (!elements.length) return;

  document.documentElement.classList.add("reveal-ready");

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      var el = entry.target;
      if (entry.isIntersecting) {
        el.classList.remove("reveal-out-up", "reveal-out-down");
        el.classList.add("is-revealed");
        return;
      }
      /* Keluar layar: elemen di atas layar keluar ke atas, elemen di bawah layar keluar ke bawah. */
      el.classList.remove("is-revealed");
      var rect = entry.boundingClientRect;
      var vh = window.innerHeight || document.documentElement.clientHeight;
      if (rect.top + rect.height / 2 < vh / 2) {
        el.classList.add("reveal-out-up");
        el.classList.remove("reveal-out-down");
      } else {
        el.classList.add("reveal-out-down");
        el.classList.remove("reveal-out-up");
      }
    });
  }, { threshold: 0.08, rootMargin: "-10% 0px -10% 0px" });

  elements.forEach(function (el) { observer.observe(el); });
})();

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

  /* ---------- Pilihan menu per pax ---------- */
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

  function describePaxSelection(main, dessert) {
    var parts = [];
    if (main) parts.push(main);
    if (dessert) parts.push(dessert);
    return parts.length ? parts.join(" \u00b7 ") : "Choose main course & dessert";
  }

  function renderPaxMenus() {
    if (!paxMenuList || !paxMenuEmpty) return;

    var previous = getSelectedCourses();
    var openPax = getOpenPax();
    var raw = paxInput ? paxInput.value.trim() : "";
    var count = /^\d+$/.test(raw) ? Number(raw) : 0;
    paxMenuList.innerHTML = "";

    if (count < 1) {
      paxMenuEmpty.textContent = "Enter the number of pax above to choose each guest's menu.";
      paxMenuEmpty.classList.remove("warn");
      paxMenuEmpty.style.display = "";
      return;
    }

    paxMenuEmpty.classList.remove("warn");
    paxMenuEmpty.style.display = "none";

    for (var i = 1; i <= count; i++) {
      var mainField = "main_course_" + i;
      var dessertField = "dessert_" + i;
      var selectedMain = previous[mainField] || "";
      var selectedDessert = previous[dessertField] || "";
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
      valueEl.textContent = describePaxSelection(selectedMain, selectedDessert);
      left.appendChild(nameEl);
      left.appendChild(valueEl);
      if (selectedMain || selectedDessert) item.classList.add("has-selection");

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

      /* Main course */
      var mainGroup = document.createElement("div");
      mainGroup.className = "pax-menu-group";
      var mainLabel = document.createElement("p");
      mainLabel.className = "pax-menu-group-label";
      mainLabel.textContent = "Main Course";
      var mainReq = document.createElement("span");
      mainReq.className = "required";
      mainReq.textContent = " *";
      mainReq.setAttribute("aria-hidden", "true");
      mainLabel.appendChild(mainReq);
      mainGroup.appendChild(mainLabel);

      var mainOptions = document.createElement("div");
      mainOptions.className = "options pax-menu-options";
      mainOptions.setAttribute("role", "radiogroup");
      mainOptions.setAttribute("aria-label", "Main course for Pax " + i);

      MAIN_COURSE_OPTIONS.forEach(function (option, optionIndex) {
        var label = document.createElement("label");
        label.className = "option pax-option";
        var input = document.createElement("input");
        input.type = "radio";
        input.name = mainField;
        input.value = option.name;
        input.id = mainField + "_" + (optionIndex + 1);
        if (selectedMain === option.name) input.checked = true;
        label.appendChild(input);

        var textWrap = document.createElement("span");
        textWrap.className = "pax-option-text";
        var optionName = document.createElement("span");
        optionName.className = "pax-option-name";
        optionName.textContent = option.name;
        var optionMeta = document.createElement("span");
        optionMeta.className = "pax-option-meta";
        optionMeta.textContent = option.type;
        textWrap.appendChild(optionName);
        textWrap.appendChild(optionMeta);
        label.appendChild(textWrap);
        mainOptions.appendChild(label);
      });

      mainGroup.appendChild(mainOptions);
      panel.appendChild(mainGroup);

      /* Dessert */
      var dessertGroup = document.createElement("div");
      dessertGroup.className = "pax-menu-group";
      var dessertLabel = document.createElement("p");
      dessertLabel.className = "pax-menu-group-label";
      dessertLabel.textContent = "Dessert";
      var dessertReq = document.createElement("span");
      dessertReq.className = "required";
      dessertReq.textContent = " *";
      dessertReq.setAttribute("aria-hidden", "true");
      dessertLabel.appendChild(dessertReq);
      dessertGroup.appendChild(dessertLabel);

      var dessertOptions = document.createElement("div");
      dessertOptions.className = "options pax-menu-options pax-dessert-options";
      dessertOptions.setAttribute("role", "radiogroup");
      dessertOptions.setAttribute("aria-label", "Dessert for Pax " + i);

      DESSERT_OPTIONS.forEach(function (dessert, optionIndex) {
        var dessertValue = dessert.meta ? dessert.name + " (" + dessert.meta + ")" : dessert.name;
        var label = document.createElement("label");
        label.className = "option pax-option";
        var input = document.createElement("input");
        input.type = "radio";
        input.name = dessertField;
        input.value = dessertValue;
        input.id = dessertField + "_" + (optionIndex + 1);
        if (selectedDessert === dessertValue) input.checked = true;
        label.appendChild(input);

        var dessertWrap = document.createElement("span");
        dessertWrap.className = "pax-option-text";
        var optionName = document.createElement("span");
        optionName.className = "pax-option-name";
        optionName.textContent = dessert.name;
        dessertWrap.appendChild(optionName);
        if (dessert.meta) {
          var optionMeta = document.createElement("span");
          optionMeta.className = "pax-option-meta";
          optionMeta.textContent = dessert.meta;
          dessertWrap.appendChild(optionMeta);
        }
        label.appendChild(dessertWrap);
        dessertOptions.appendChild(label);
      });

      dessertGroup.appendChild(dessertOptions);
      panel.appendChild(dessertGroup);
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
      if (!input || input.type !== "radio") return;
      if (input.name.indexOf("main_course_") !== 0 && input.name.indexOf("dessert_") !== 0) return;
      var item = input.closest(".pax-menu-item");
      if (!item) return;
      var mainSel = item.querySelector('input[name^="main_course_"]:checked');
      var dessertSel = item.querySelector('input[name^="dessert_"]:checked');
      var valueEl = item.querySelector(".pax-menu-value");
      if (valueEl) valueEl.textContent = describePaxSelection(mainSel ? mainSel.value : "", dessertSel ? dessertSel.value : "");
      item.classList.toggle("has-selection", !!(mainSel || dessertSel));
      if (mainSel && dessertSel) item.classList.remove("missing");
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
    var paxCount = Number(pax);
    var paxItems = form.querySelectorAll(".pax-menu-item");

    function revealMissingPax(item) {
      if (!item) return;
      var toggleBtn = item.querySelector(".pax-menu-toggle");
      var panelEl = item.querySelector(".pax-menu-panel");
      if (toggleBtn && panelEl) {
        toggleBtn.setAttribute("aria-expanded", "true");
        panelEl.hidden = false;
      }
      item.classList.add("missing");
    }

    var mainCourses = [];
    var desserts = [];
    for (var i = 1; i <= paxCount; i++) {
      var paxItem = paxItems[i - 1];
      var chosenCourse = form.querySelector('input[name="main_course_' + i + '"]:checked');
      if (!chosenCourse) {
        revealMissingPax(paxItem);
        return showError("Please choose a main course for Pax " + i + ".");
      }
      mainCourses.push(chosenCourse.value);

      var chosenDessert = form.querySelector('input[name="dessert_' + i + '"]:checked');
      if (!chosenDessert) {
        revealMissingPax(paxItem);
        return showError("Please choose a dessert for Pax " + i + ".");
      }
      desserts.push(chosenDessert.value);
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
      rows.push(["Pax " + (index + 1) + " Dessert", desserts[index]]);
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
          desserts: desserts,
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
            name: name, phone: phone, pax: pax, mainCourses: mainCourses, desserts: desserts,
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
