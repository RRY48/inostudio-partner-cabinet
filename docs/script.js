(function () {
  "use strict";

  var nav = document.getElementById("nav");
  var navToggle = document.getElementById("nav-toggle");
  if (nav && navToggle) {
    navToggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      navToggle.setAttribute("aria-expanded", String(open));
    });
    nav.addEventListener("click", function (e) {
      if (e.target && e.target.closest && e.target.closest("a")) {
        nav.classList.remove("open");
        navToggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  var form = document.getElementById("lead-form");
  var msg = document.getElementById("form-msg");
  if (form && msg) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      msg.className = "form-msg";
      msg.textContent = "";
      var data = Object.fromEntries(new FormData(form).entries());
      var required = [
        ["name", "Укажите имя"],
        ["company", "Укажите компанию"],
        ["email", "Укажите email"]
      ];
      for (var i = 0; i < required.length; i++) {
        var key = required[i][0];
        if (!String(data[key] || "").trim()) {
          msg.classList.add("error");
          msg.textContent = required[i][1];
          return;
        }
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
        msg.classList.add("error");
        msg.textContent = "Проверьте email";
        return;
      }
      msg.classList.add("success");
      msg.textContent = "Спасибо! Заявка принята. Свяжемся с вами в течение 4 рабочих часов.";
      form.reset();
    });
  }
})();
