(function () {
  var mount = document.getElementById('nav-mount');
  if (!mount) return;

  fetch('/piano-pogo/assets/nav.html')
    .then(function (res) { return res.text(); })
    .then(function (html) {
      mount.innerHTML = html;

      var current = mount.getAttribute('data-active');
      if (!current) return;

      var link = mount.querySelector('a[data-nav="' + current + '"]');
      if (link) {
        link.classList.add('active');
        link.setAttribute('aria-current', 'page');
      }
    });
})();
