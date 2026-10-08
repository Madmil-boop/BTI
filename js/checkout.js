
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
                    <div class="cart-item" style="display: flex; justify-content: space-between; align-items: center; padding: 12px 0; border-bottom: 1px dashed #e2e8f0;">
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <button class="delete-item-btn" data-index="${index}" style="background: none; border: none; color: #e53e3e; cursor: pointer; font-size: 16px; padding: 0 5px;" title="Remove Item">
                              🗑️
                            </button>
                            <div>
                                <span class="item-name" style="font-weight: 500;">${item.name}</span>
                                <span class="item-qty" style="color: #718096; font-size: 13px; margin-left: 5px;">x${qtyNum}</span>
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
        button.addEventListener('click', function(e) {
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

// 6. Initialize PayPal Checkout Engine
function initPayPalButton(cart, totalPrice, errorBox) {
  const container = document.getElementById('paypal-button-container');
  if (container) container.innerHTML = ""; // Wipe container to keep buttons fresh

  paypal.Buttons({
    fundingSource: paypal.FUNDING.PAYPAL,
    
    onInit: function (data, actions) {
      actions.disable(); 
      
      const policyCheckbox = document.querySelector('#policies-btn');
      if (policyCheckbox) {
          // Detect changes to checkout policy box variables
          policyCheckbox.addEventListener('change', function () {
            if (this.checked) { actions.enable(); } else { actions.disable(); }
          });
      }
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
      return actions.order.capture().then(function (details) {
        // 1. FIXED: Explicitly declare buyerEmail from the PayPal response payload
        const buyerEmail = details.payer.email_address;
        const txId = details.id; 

        // 2. Now this console log will print flawlessly without crashing
        console.log("PAYMENT SUCCESS! Email:", buyerEmail, "TX ID:", txId);

        // 3. Clear the shopping cart out of browser memory so they don't accidentally pay twice
        localStorage.removeItem('pending_cart');

        // 4. Redirect smoothly to your user data input form workflow
        window.location.href = `uploadform.html?email=${encodeURIComponent(buyerEmail)}&tx=${txId}`;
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
