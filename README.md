# ArtNest – Online Painting Gallery (HTML + CSS + Bootstrap 5)

Open index.html in a browser, or upload the whole folder to your hosting (public_html).

Pages: index, paintings (all + category filter via ?cat=abstract etc.), product (?id=), offers, artists,
artist-profile (?id=), sell-paintings, tips-for-artists, blog, blog-details, video-gallery, about, contact,
faq, cart, wishlist, checkout, login, policies, 404.

- assets/css/style.css – all styling (theme colour: --gold #b59677)
- assets/js/data.js    – paintings & artists list (edit to add your own; replace img paths with real photos)
- assets/js/main.js    – cart/wishlist (localStorage), filters, product page, forms
- Rename brand: search & replace "ArtNest".
- Payment gateway hook: placeOrder() in main.js. Forms are front-end only – connect to PHP/backend.
