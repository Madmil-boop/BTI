
document.addEventListener("DOMContentLoaded", function () {
  renderCheckoutPage();
});

// Main execution block grouped into a function so we can refresh the view on item deletes
function renderCheckoutPage() {
  const savedCartData = localStorage.getItem('pending_cart');
  const cartSummary = document.getElementById('cart-summary');
  const errorBox = document.getElementById('error-box');
  const totalEl = document.getElementById('cart-total');
  const container = document.getElementById('paypal-button-container');

  // 1. If no data or cart array is empty, handle empty state
  if (!savedCartData || savedCartData === "[]") {
    if (cartSummary) cartSummary.innerHTML = "";
    if (totalEl) totalEl.innerText = "\$0.00";
    if (container) container.innerHTML = ""; // Hide PayPal if empty
    if (errorBox) {
      errorBox.innerText = "Your cart is empty. Please return to the store and add items.";
      errorBox.style.display = "block";
    }
    return;
  }

  try {
    const cart = JSON.parse(savedCartData);
    let totalPrice = 0;

    if (cartSummary) cartSummary.innerHTML = "";

    // 2. Loop through and build each item with its own explicit trash can button
    cart.forEach((item, index) => {
      const priceNum = parseFloat(item.price);
      const qtyNum = parseInt(item.qty, 10) || 1;
      const itemTotal = priceNum * qtyNum;
      totalPrice += itemTotal;

      if (cartSummary) {
        // We add a specific 'data-index' to the trash can button so JavaScript knows exactly which row it belongs to
        cartSummary.innerHTML += `
                    <div class="cart-item" style="display: flex; align-items: stretch; padding: 12px 0; border-top: 1px dashed #e2e8f0; flex-direction: row; gap: 125px;">
                      <div style="display: grid; align-items: center; gap: 10px;">
                        <span class="item-name" style="font-weight: 500;">${item.name}</span>
                        <div>
                          <div class="item-qty" style="color: #718096; font-size: 13px; margin-left: 5px; display: flex; gap: 0px; flex-wrap: wrap;">
                            <button class="qty-btn" data-index="${index}" data-action="decrease" style="background: none; border: 1px solid #718096; color: #4a5568; cursor: pointer; font-size: 20px; padding: 0 9px;" title="Decrease Quantity">-</button>
                            <span style=" border: 1px solid #718096; padding: 5px 9px;">${qtyNum}</span>
                            <button class="qty-btn" data-index="${index}" data-action="increase" style="background: none; border: 1px solid #718096; color: #4a5568; cursor: pointer; font-size: 20px; padding: 0 9px;" title="Increase Quantity">+</button>
                          <button class="delete-item-btn" data-index="${index}" style="background: none; border: 1px solid #718096; color: #cbd5e0; cursor: pointer; font-size: 16px; padding: 0 9px;" title="Remove Item">
                            🗑️
                          </button>
                          </div>
                        </div>  
                      </div>  
                      <span class="item-price" style="font-weight: 600;">$${itemTotal.toFixed(2)}</span>
                    </div>
                `;
      }
    });

    if (totalEl) totalEl.innerText = `$${totalPrice.toFixed(2)}`;
    if (errorBox) errorBox.style.display = "none";

    // 3. Setup individual click event detectors for the newborn trash buttons
    setupDeleteButtons();
    setupQtyButtons();


    // 4. Fire up the native policy agreement engine with PayPal
    initPayPalButton(cart, totalPrice, errorBox);

  } catch (e) {
    console.error("Cart Engine Render Failure:", e);
    if (errorBox) {
      errorBox.innerText = "Error loading cart checkout data: " + e.message;
      errorBox.style.display = "block";
    }
  }
}

// 5. Intercept individual trash button clicks
function setupDeleteButtons() {
  const deleteButtons = document.querySelectorAll('.delete-item-btn');


  deleteButtons.forEach(button => {
    button.addEventListener('click', function (e) {
      e.preventDefault();

      // Read which array index row slot we targeted
      const targetIndex = parseInt(this.getAttribute('data-index'), 10);

      let cart = JSON.parse(localStorage.getItem('pending_cart')) || [];

      // Remove just that single targeted item element from the array list
      cart.splice(targetIndex, 1);

      // Save the lighter, updated array back to browser local storage memory
      localStorage.setItem('pending_cart', JSON.stringify(cart));

      // Instantly re-trigger page rendering calculations to update the view without a harsh refresh
      renderCheckoutPage();
    });
  });
}

//set up qty buttons
function setupQtyButtons() {
  const qtyButtons = document.querySelectorAll('.qty-btn');
  qtyButtons.forEach(button => {
    button.addEventListener('click', function (e) {
      e.preventDefault();

      // Read which array index row slot we targeted
      const targetIndex = parseInt(this.getAttribute('data-index'), 10);
      const action = this.getAttribute('data-action');

      let cart = JSON.parse(localStorage.getItem('pending_cart')) || [];

      // Update the quantity of the targeted item
      if (action === 'increase') {
        cart[targetIndex].qty += 1;
      } else if (action === 'decrease') {
        cart[targetIndex].qty = Math.max(1, cart[targetIndex].qty - 1);
      }

      // Save the updated array back to browser local storage memory
      localStorage.setItem('pending_cart', JSON.stringify(cart));

      // Instantly re-trigger page rendering calculations to update the view without a harsh refresh
      renderCheckoutPage();
    });
  });
}

// 6. Initialize PayPal Checkout Engine
function initPayPalButton(cart, totalPrice, errorBox) {
  const container = document.getElementById('paypal-button-container');
  if (container) container.innerHTML = ""; // Wipe container to keep buttons fresh

  paypal.Buttons({
    fundingSource: paypal.FUNDING.PAYPAL,

    // 1. Keep your onInit clean to handle the initial disabled state
    onInit: function (data, actions) {
      actions.disable();

      const policyCheckbox = document.querySelector('#policies-btn');
      if (policyCheckbox) {
        policyCheckbox.addEventListener('change', function () {
          if (this.checked) {
            actions.enable();
          } else {
            actions.disable();
          }
        });
      }
    },

    // 2. Add the onClick handler to intercept clicks when disabled
    onClick: function (data, actions) {
      const policyCheckbox = document.querySelector('#policies-btn');
      const policiesRow = document.querySelector('.policies');

      if (policyCheckbox && !policyCheckbox.checked) {
        policiesRow.animate(
          [
            { transform: 'translateX(0)' },
            { transform: 'translateX(-8px)' },
            { transform: 'translateX(8px)' },
            { transform: 'translateX(-8px)' },
            { transform: 'translateX(8px)' },
            { transform: 'translateX(0)' }
          ],
          { duration: 400, easing: 'cubic-bezier(0.36, 0.07, 0.19, 0.97)' }
        );
        document.getElementById('error-box').textContent =
          'Please agree to the Terms of Service and Privacy Policy.';
        return actions.reject();
      }

      document.getElementById('error-box').textContent = '';
      return actions.resolve();
    },


    createOrder: function (data, actions) {
      const paypalItems = cart.map(item => ({
        name: item.name,
        unit_amount: { currency_code: "USD", value: parseFloat(item.price).toFixed(2) },
        quantity: item.qty.toString()
      }));

      return actions.order.create({
        purchase_units: [{
          amount: {
            currency_code: "USD",
            value: totalPrice.toFixed(2),
            breakdown: { item_total: { currency_code: "USD", value: totalPrice.toFixed(2) } }
          },
          items: paypalItems
        }]
      });
    },


    onApprove: function (data, actions) {
      return actions.order.capture().then(async function (details) {

        // Get customer's email from PayPal
        const customerEmail = details.payer.email_address;

        // Save email in local storage
        if (customerEmail) {
          localStorage.setItem("customerEmail", customerEmail);
        }

        // Clear the cart so they don't accidentally pay twice
        localStorage.removeItem('pending_cart');

        try {
          // Ask the Worker to verify the payment and email the upload link
          const res = await fetch(
            "https://incominguser.vasmarton.workers.dev/order-complete",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ orderID: data.orderID })
            }
          );

          window.location.href = res.ok
            ? "confirmation.html"
            : "confirmation.html?problem=1";

        } catch (err) {
          console.error("order-complete failed:", err);
          window.location.href = "confirmation.html?problem=1";
        }
      });
    },





    onError: function (err) {
      console.error("PayPal Engine Error:", err);
      if (errorBox) {
        errorBox.innerText = "An error occurred with PayPal checkout. Please try again.";
        errorBox.style.display = "block";
      }
    }
  }).render('#paypal-button-container');
}
