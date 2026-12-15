(function () {
  "use strict";

  // Mobile navigation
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

  // Lead form
  var form = document.getElementById("lead-form");
  var msg = document.getElementById("form-msg");
  if (form && msg) {
    form.addEventListener("submit", async function (e) {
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
          var el = form.querySelector('[name="' + key + '"]');
          if (el) el.focus();
          return;
        }
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
        msg.classList.add("error");
        msg.textContent = "Проверьте email";
        var emailEl = form.querySelector('[name="email"]');
        if (emailEl) emailEl.focus();
        return;
      }

      var btn = form.querySelector('button[type="submit"]');
      var label = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Отправляем…";

      try {
        var res = await fetch("/api/lead", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data)
        });
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        if (!res.ok) throw new Error("bad response");
        msg.classList.add("success");
        msg.textContent = "Спасибо! Заявка принята. Свяжемся с вами в течение 4 рабочих часов.";
        form.reset();
      } catch (err) {
        msg.classList.add("error");
        msg.textContent = "Не удалось отправить. Попробуйте ещё раз.";
      } finally {
        btn.disabled = false;
        btn.textContent = label;
      }
    });
  }
})();
