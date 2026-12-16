// Show the customer's email address
const userEmailElement = document.getElementById('user-email');
const savedEmail = localStorage.getItem('customerEmail');

if (userEmailElement && savedEmail) {
  userEmailElement.textContent = savedEmail;
}

// Read the end of the web address: ?review=1 or ?problem=1
const params = new URLSearchParams(window.location.search);

// Swaps the success wording for a different message
function showMessage(label, heading, firstText, secondText) {
  const paragraphs = document.querySelectorAll('.confirmation-box .top p');

  document.querySelector('.success-icon').textContent = '!';
  document.querySelector('.success-label').textContent = label;
  document.querySelector('.confirmation-box h1').textContent = heading;
  paragraphs[1].textContent = firstText;
  paragraphs[2].textContent = secondText;

  // Hide the "What's Next?" list and the "check your spam folder" line
  document.querySelector('.next-steps').style.display = 'none';
  document.querySelector('.confirmation-box > p').style.display = 'none';
}

if (params.has('review')) {
  // Money was taken, but the order needs a person to check it
  showMessage(
    'PAYMENT RECEIVED',
    'We are checking your order',
    'Your payment was received. We will email you shortly with the next step.',
    'Please do not pay again. Questions? Write to info@betweentheirons.com.'
  );
} else if (params.has('problem')) {
  // We don't know for sure whether the payment went through
  showMessage(
    'PAYMENT NOT CONFIRMED',
    'Something went wrong',
    'We could not confirm your payment.',
    'Before trying again, check your PayPal account. If you were charged, write to info@betweentheirons.com.'
  );

  // Progress bar: stop at "Pay"
  const steps = document.querySelectorAll('.progress-indicator li');
  steps[1].className = 'active';
  steps[2].className = '';
}

if (params.has('addons')) {
  // Only add-ons were bought, so there is no upload link email
  const paragraphs = document.querySelectorAll('.confirmation-box .top p');
  paragraphs[2].textContent = 'We will be in touch about your add-on. To send a video for it, use the upload link from your earlier order.';

  document.querySelector('.progress-bar-section').style.display = 'none';
  document.querySelector('.next-steps').style.display = 'none';
  document.querySelector('.confirmation-box > p').style.display = 'none';
}