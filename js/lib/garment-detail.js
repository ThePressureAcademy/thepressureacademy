const dialog = document.getElementById('garment-detail');
const image = dialog.querySelector('img');
const view = dialog.querySelector('.detail-scroll');

if (typeof dialog.showModal === 'function') {
  for (const link of document.querySelectorAll('[data-detail-view]')) {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const hoodie = link.dataset.detailView === 'hoodie';
      const title = hoodie ? 'Hoodie embroidery' : 'Tee back print';
      dialog.querySelector('h2').textContent = title;
      image.alt = hoodie ? 'Actual rust hoodie with raised Pressure Tested lettering and the moko below.' : 'Actual charcoal tee with the cream patterned back print.';
      image.src = link.href;
      dialog.showModal();
      view.scrollLeft = Math.max(0, (view.scrollWidth - view.clientWidth) / 2);
      view.scrollTop = Math.max(0, (hoodie ? 650 : 550) - view.clientHeight / 2);
    });
  }
}
function openLinkedView() {
  if (location.hash === '#hoodie-lettering') {
    const input = document.getElementById('hoodie-lettering');
    if (input) {
      input.checked = true;
      document.getElementById('hoodie').scrollIntoView({ block: 'start' });
    }
  }
}
window.addEventListener('hashchange', openLinkedView);
openLinkedView();
