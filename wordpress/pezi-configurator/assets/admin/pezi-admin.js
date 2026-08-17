/**
 * Progressive enhancement for PEZI admin screens.
 * If this file fails to load, WordPress forms and links still work.
 */
(function () {
  var root = document.querySelector(".pezi-admin");
  if (!root) {
    return;
  }

  var i18n = window.peziAdmin && window.peziAdmin.i18n ? window.peziAdmin.i18n : {};

  function announce(message) {
    var live = root.querySelector(".pezi-sr-status");
    if (!live) {
      live = document.createElement("p");
      live.className = "pezi-sr-status screen-reader-text";
      live.setAttribute("aria-live", "polite");
      root.appendChild(live);
    }
    live.textContent = message || "";
  }

  function copyText(text) {
    if (!text) {
      return Promise.reject();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "readonly");
    area.style.position = "absolute";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand("copy");
      document.body.removeChild(area);
      return Promise.resolve();
    } catch (err) {
      document.body.removeChild(area);
      return Promise.reject(err);
    }
  }

  root.addEventListener("click", function (event) {
    var copyBtn = event.target.closest(".pezi-copy");
    if (copyBtn) {
      event.preventDefault();
      var value = copyBtn.getAttribute("data-pezi-copy") || "";
      var targetId = copyBtn.getAttribute("data-pezi-copy-target");
      if (targetId) {
        var node = document.getElementById(targetId);
        value = node ? node.textContent : "";
      }
      copyText(value).then(
        function () {
          announce(i18n.copied || "Copied to clipboard.");
          copyBtn.setAttribute("data-copied", "1");
        },
        function () {
          announce(i18n.copyFailed || "Copy failed.");
        },
      );
      return;
    }

    var tipBtn = event.target.closest(".pezi-tooltip__toggle");
    if (tipBtn) {
      var wrap = tipBtn.closest(".pezi-tooltip");
      var open = wrap.classList.contains("is-open");
      Array.prototype.forEach.call(root.querySelectorAll(".pezi-tooltip.is-open"), function (el) {
        el.classList.remove("is-open");
        var b = el.querySelector(".pezi-tooltip__toggle");
        if (b) {
          b.setAttribute("aria-expanded", "false");
        }
      });
      if (!open) {
        wrap.classList.add("is-open");
        tipBtn.setAttribute("aria-expanded", "true");
      }
    }
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      Array.prototype.forEach.call(root.querySelectorAll(".pezi-tooltip.is-open"), function (el) {
        el.classList.remove("is-open");
        var b = el.querySelector(".pezi-tooltip__toggle");
        if (b) {
          b.setAttribute("aria-expanded", "false");
          b.focus();
        }
      });
    }
  });

  document.addEventListener("click", function (event) {
    if (!event.target.closest(".pezi-tooltip")) {
      Array.prototype.forEach.call(root.querySelectorAll(".pezi-tooltip.is-open"), function (el) {
        el.classList.remove("is-open");
        var b = el.querySelector(".pezi-tooltip__toggle");
        if (b) {
          b.setAttribute("aria-expanded", "false");
        }
      });
    }
  });

  var forms = root.querySelectorAll(".pezi-admin-form");
  Array.prototype.forEach.call(forms, function (form) {
    var bar = root.querySelector(".pezi-savebar");
    var msg = bar ? bar.querySelector(".pezi-savebar__msg") : null;
    var dirty = false;

    function markDirty() {
      dirty = true;
      if (bar) {
        bar.hidden = false;
      }
      if (msg) {
        msg.textContent = i18n.unsaved || "You have unsaved changes.";
      }
    }

    form.addEventListener("change", markDirty);
    form.addEventListener("input", markDirty);
    form.addEventListener("submit", function () {
      dirty = false;
    });

    window.addEventListener("beforeunload", function (event) {
      if (!dirty) {
        return;
      }
      event.preventDefault();
      event.returnValue = i18n.leave || "";
    });
  });

  Array.prototype.forEach.call(root.querySelectorAll(".pezi-danger-form"), function (form) {
    form.addEventListener("submit", function (event) {
      var kind = form.getAttribute("data-pezi-confirm");
      var message =
        kind === "reset"
          ? i18n.confirmReset
          : kind === "clear"
            ? i18n.confirmClear
            : kind === "generate"
              ? i18n.confirmGenerate
              : "";
      if (message && !window.confirm(message)) {
        event.preventDefault();
      }
    });
  });
})();
