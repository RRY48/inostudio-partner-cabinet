(function () {
  "use strict";

  var LOGIN = "RRY";
  var PASS_HASH = "d767cb41f778418e1a8eff1d96732a45df5ede89bbeb1e070ef624192b1e06c2";
  var STORAGE_KEY = "pc_unlocked";

  var gate = document.getElementById("gate");
  var app = document.getElementById("app");
  var form = document.getElementById("gate-form");
  var errorBox = document.getElementById("gate-error");
  if (!gate || !app || !form) return;

  function showApp() {
    gate.classList.add("hidden");
    app.hidden = false;
  }
  function showGate() {
    gate.classList.remove("hidden");
    app.hidden = true;
  }

  function sha256Hex(text) {
    return new Promise(function (resolve, reject) {
      if (!window.crypto || !window.crypto.subtle) {
        reject(new Error("crypto.subtle unavailable"));
        return;
      }
      var data = new TextEncoder().encode(text);
      window.crypto.subtle.digest("SHA-256", data).then(function (buf) {
        var bytes = new Uint8Array(buf);
        var hex = "";
        for (var i = 0; i < bytes.length; i++) {
          hex += bytes[i].toString(16).padStart(2, "0");
        }
        resolve(hex);
      }).catch(reject);
    });
  }

  if (sessionStorage.getItem(STORAGE_KEY) === "1") {
    showApp();
  } else {
    showGate();
  }

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    errorBox.classList.remove("show");
    var user = document.getElementById("gate-user").value.trim();
    var pass = document.getElementById("gate-pass").value;

    if (user !== LOGIN) {
      errorBox.classList.add("show");
      document.getElementById("gate-pass").value = "";
      return;
    }

    try {
      var hash = await sha256Hex(pass);
      if (hash === PASS_HASH) {
        sessionStorage.setItem(STORAGE_KEY, "1");
        showApp();
        window.scrollTo(0, 0);
      } else {
        errorBox.classList.add("show");
        document.getElementById("gate-pass").value = "";
        document.getElementById("gate-pass").focus();
      }
    } catch (err) {
      errorBox.textContent = "Не удалось проверить пароль в этом браузере. Откройте страницу по HTTPS или localhost.";
      errorBox.classList.add("show");
    }
  });

  var logoutBtn = document.getElementById("logout-btn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", function () {
      sessionStorage.removeItem(STORAGE_KEY);
      window.location.reload();
    });
  }
})();
