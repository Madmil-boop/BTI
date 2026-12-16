
const WORKER_URL = "https://incominguser.vasmarton.workers.dev";

document.addEventListener("DOMContentLoaded", function () {
  renderCheckoutPage();
});

// Reads the saved cart from the browser
function getCart() {
  return JSON.parse(localStorage.getItem('pending_cart')) || [];
}

// Draws the order summary (runs again after any cart change)
function renderCheckoutPage() {
  const savedCartData = localStorage.getItem('pending_cart');
  const cartSummary = document.getElementById('cart-summary');
  const errorBox = document.getElementById('error-box');
  const totalEl = document.getElementById('cart-total');
  const container = document.getElementById('paypal-button-container');

  // Empty cart
  if (!savedCartData || savedCartData === "[]") {
    if (cartSummary) cartSummary.innerHTML = "";
    if (totalEl) totalEl.innerText = "$0.00";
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

    if (cartSummary) {
      cartSummary.innerHTML = "";

      cart.forEach((item, index) => {
        const priceNum = parseFloat(item.price) || 0;
        const qtyNum = parseInt(item.qty, 10) || 1;
        const itemTotal = priceNum * qtyNum;
        totalPrice += itemTotal;

        const row = document.createElement("div");
        row.className = "cart-item";
        row.style.cssText = "display: flex; align-items: stretch; padding: 12px 0; border-top: 1px dashed #e2e8f0; flex-direction: row; gap: 125px;";

        const leftCol = document.createElement("div");
        leftCol.style.cssText = "display: grid; align-items: center; gap: 10px;";

        const nameSpan = document.createElement("span");
        nameSpan.className = "item-name";
        nameSpan.style.fontWeight = "500";
        nameSpan.textContent = item.name; // textContent is safe against injected HTML

        const qtyWrapper = document.createElement("div");
        qtyWrapper.className = "item-qty";
        qtyWrapper.style.cssText = "color: #718096; font-size: 13px; margin-left: 5px; display: flex; gap: 0px; flex-wrap: wrap;";

        const decBtn = document.createElement("button");
        decBtn.className = "qty-btn";
        decBtn.dataset.index = index;
        decBtn.dataset.action = "decrease";
        decBtn.style.cssText = "background: none; border: 1px solid #718096; color: #4a5568; cursor: pointer; font-size: 20px; padding: 0 9px;";
        decBtn.title = "Decrease Quantity";
        decBtn.textContent = "-";

        const qtySpan = document.createElement("span");
        qtySpan.style.cssText = "border: 1px solid #718096; padding: 5px 9px;";
        qtySpan.textContent = qtyNum;

        const incBtn = document.createElement("button");
        incBtn.className = "qty-btn";
        incBtn.dataset.index = index;
        incBtn.dataset.action = "increase";
        incBtn.style.cssText = "background: none; border: 1px solid #718096; color: #4a5568; cursor: pointer; font-size: 20px; padding: 0 9px;";
        incBtn.title = "Increase Quantity";
        incBtn.textContent = "+";

        const delBtn = document.createElement("button");
        delBtn.className = "delete-item-btn";
        delBtn.dataset.index = index;
        delBtn.style.cssText = "background: none; border: 1px solid #718096; color: #cbd5e0; cursor: pointer; font-size: 16px; padding: 0 9px;";
        delBtn.title = "Remove Item";
        delBtn.textContent = "🗑️";

        qtyWrapper.append(decBtn, qtySpan, incBtn, delBtn);
        leftCol.append(nameSpan, qtyWrapper);

        const priceSpan = document.createElement("span");
        priceSpan.className = "item-price";
        priceSpan.style.fontWeight = "600";
        priceSpan.textContent = `$${itemTotal.toFixed(2)}`;

        row.append(leftCol, priceSpan);
        cartSummary.appendChild(row);
      });
    }

    if (totalEl) totalEl.innerText = `$${totalPrice.toFixed(2)}`;
    if (errorBox) errorBox.style.display = "none";

    setupDeleteButtons();
    setupQtyButtons();
    initPayPalButton(errorBox);

  } catch (e) {
    console.error("Cart render failure:", e);
    if (errorBox) {
      errorBox.innerText = "Error loading your cart. Please return to the store and try again.";
      errorBox.style.display = "block";
    }
  }
}

// Trash buttons
function setupDeleteButtons() {
  document.querySelectorAll('.delete-item-btn').forEach(button => {
    button.addEventListener('click', function (e) {
      e.preventDefault();
      const cart = getCart();
      cart.splice(parseInt(this.dataset.index, 10), 1);
      localStorage.setItem('pending_cart', JSON.stringify(cart));
      renderCheckoutPage();
    });
  });
}

// + and - buttons
function setupQtyButtons() {
  document.querySelectorAll('.qty-btn').forEach(button => {
    button.addEventListener('click', function (e) {
      e.preventDefault();
      const cart = getCart();
      const item = cart[parseInt(this.dataset.index, 10)];
      const qty = parseInt(item.qty, 10) || 1; // always treat quantity as a number

      item.qty = this.dataset.action === 'increase' ? qty + 1 : Math.max(1, qty - 1);

      localStorage.setItem('pending_cart', JSON.stringify(cart));
      renderCheckoutPage();
    });
  });
}

// PayPal button
function initPayPalButton(errorBox) {
  const container = document.getElementById('paypal-button-container');
  if (container) container.innerHTML = "";

  const policyCheckbox = document.querySelector('#policies-btn');
  const policiesRow = document.querySelector('.policies');

  paypal.Buttons({
    fundingSource: paypal.FUNDING.PAYPAL,

    // Button stays disabled until the policies box is ticked
    onInit: function (data, actions) {
      if (policyCheckbox && policyCheckbox.checked) {
        actions.enable();
      } else {
        actions.disable();
      }

      if (policyCheckbox) {
        policyCheckbox.onchange = function () {
          if (this.checked) {
            actions.enable();
          } else {
            actions.disable();
          }
        };
      }
    },

    onClick: function (data, actions) {
      if (policyCheckbox && !policyCheckbox.checked) {
        if (policiesRow) {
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
        }
        if (errorBox) {
          errorBox.textContent = 'Please agree to the Terms of Service and Privacy Policy.';
          errorBox.style.display = 'block';
        }
        return actions.reject();
      }

      if (errorBox) {
        errorBox.textContent = '';
        errorBox.style.display = 'none';
      }
      return actions.resolve();
    },

    // Sends only product ids and quantities; the Worker sets the prices
    createOrder: async function () {
      const NAME_TO_SLUG = {
        "Basic Video Analysis": "single-analysis",
        "Single Analysis": "single-analysis",
        "3-Analysis Development": "3-analysis-development",
        "5-Analysis Development": "5-analysis-development",
        "Player Highlight Reel": "highlight-reel",
        "Recruitment Reel Package": "recruitment-reel",
        "Focus Plan": "focus-plan",
        "Shift Extraction": "shift-extraction"
      };

      const sanitizedCart = getCart().map(item => ({
        id: item.id || NAME_TO_SLUG[item.name] || item.name,
        quantity: parseInt(item.qty, 10) || 1
      }));

      const response = await fetch(`${WORKER_URL}/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cart: sanitizedCart })
      });

      const orderData = await response.json();

      if (!response.ok || !orderData.id) {
        console.error("Order creation failed:", orderData);
        if (errorBox) {
          errorBox.innerText = "An error occurred while creating the order. Please try again.";
          errorBox.style.display = "block";
        }
        throw new Error("Order creation failed");
      }
      return orderData.id;
    },

    onApprove: async function (data) {
      try {
        const captureRes = await fetch(`${WORKER_URL}/capture-order`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderID: data.orderID })
        });

        const details = await captureRes.json();
        const paid = details.status === "COMPLETED" || details.status === "REVIEW";

        if (!captureRes.ok || !paid) {
          throw new Error(details.error || `Server error (${captureRes.status})`);
        }

        if (details.payerEmail) {
          localStorage.setItem("customerEmail", details.payerEmail);
        }

        // Money has been taken, so empty the cart either way
        localStorage.removeItem('pending_cart');
        let page = "confirmation.html";
        if (details.status === "REVIEW") page += "?review=1";
        else if (details.addOnsOnly) page += "?addons=1";
        window.location.href = page;

      } catch (err) {
        console.error("Capture failed:", err);
        window.location.href = "confirmation.html?problem=1";
      }
    },

    onError: function (err) {
      console.error("PayPal error:", err);
      if (errorBox) {
        errorBox.innerText = "An error occurred with PayPal checkout. Please try again.";
        errorBox.style.display = "block";
      }
    }
  }).render('#paypal-button-container');
}