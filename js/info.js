// Highlights the sub-tab for the section you are reading.
(function () {
  var links = document.querySelectorAll('.info-subtabs a[href^="#"]');
  if (!links.length || !('IntersectionObserver' in window)) return;

  var byId = {};
  links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      links.forEach(function (a) { a.classList.remove('is-current'); });
      var link = byId[entry.target.id];
      if (link) link.classList.add('is-current');
    });
  }, { rootMargin: '-100px 0px -65% 0px' });

  Object.keys(byId).forEach(function (id) {
    var el = document.getElementById(id);
    if (el) observer.observe(el);
  });

  // mark the first one right away
  links[0].classList.add('is-current');
})();