(function () {
  document.addEventListener('click', function (event) {
    const btn = event.target.closest('.price-action');
    if (!btn) return;

    event.preventDefault();

    const productId = btn.id; // e.g., "single-analysis", "3-analysis-development"
    const productName = btn.getAttribute('data-name');
    const productPrice = parseFloat(btn.getAttribute('data-price'));

    if (!productId) {
      console.error("Missing button id attribute on:", btn);
      return;
    }

    let cart = JSON.parse(localStorage.getItem('pending_cart')) || [];

    // Match by productId so items stay aligned with the Worker's PRODUCT_CATALOG
    const existingItem = cart.find(item => item.id === productId);

    if (existingItem) {
      existingItem.qty += 1;
    } else {
      cart.push({
        id: productId,
        name: productName,
        price: productPrice,
        qty: 1
      });
    }

    localStorage.setItem('pending_cart', JSON.stringify(cart));
    window.location.href = 'Checkout.html';
  });
})();
