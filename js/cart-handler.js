(function () {
  document.addEventListener('click', function (event) {
    if (event.target && event.target.classList.contains('price-action')) {
      event.preventDefault();

      const productName = event.target.getAttribute('data-name');
      const productPrice = parseFloat(event.target.getAttribute('data-price'));

      // 1. Pull the existing cart from memory, or start a clean empty list if it doesn't exist
      let cart = JSON.parse(localStorage.getItem('pending_cart')) || [];

      // 2. Check if this exact product is already inside the cart array
      const existingItem = cart.find(item => item.name === productName);

      if (existingItem) {
        // If it's already there, simply increase the quantity count by 1
        existingItem.qty += 1;
      } else {
        // If it's a completely new item, push it into our cart array list
        cart.push({
          name: productName,
          price: productPrice,
          qty: 1
        });
      }

      // 3. Save our newly updated cumulative cart back into the local browser memory
      localStorage.setItem('pending_cart', JSON.stringify(cart));

      // 4. Move the user over to the Checkout desk layout
      window.location.href = 'Checkout.html';
    }
  });
})();
