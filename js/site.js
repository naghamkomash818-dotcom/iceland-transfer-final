(() => {
    const tours = window.IT_TOURS || [];
    const vehicles = window.IT_VEHICLES || [];

    const money = n => new Intl.NumberFormat('en-IE', {
        style: 'currency',
        currency: 'EUR',
        maximumFractionDigits: 0
    }).format(n);

    // HEADER
    const nav = `
    <header class="site-header">

        <a class="brand" href="index.html">
            <img src="images/logo.jpg" alt="Iceland Transfer">
            <span>
                ICELAND TRANSFER
                <small>YOUR JOURNEY, OUR DRIVE</small>
            </span>
        </a>

        <button class="menu-toggle" aria-label="Open menu">☰</button>

        <nav>
            <a href="index.html">Home</a>

            <div class="nav-dropdown">
                <button class="nav-dropdown-toggle" type="button">
                    Tour <span>⌄</span>
                </button>

                <div class="nav-dropdown-menu">
                    <a href="tours.html">Private Tour</a>
                    <a href="tours.html#multi">Multi-day</a>
                    <a href="airport-transfers.html">Airport Transfers</a>
                    <a href="custom-tours.html">Custom Tours</a>
                </div>
            </div>

            <a href="about.html">About</a>
            <a href="contact.html">Contact</a>
            <a class="nav-cta" href="tours.html">Book Now</a>
        </nav>

    </header>`;

    // FOOTER
    const footer = `
    <footer class="site-footer">

        <div>
            <a class="brand footer-brand" href="index.html">
                <img src="images/logo.jpg" alt="Iceland Transfer">
                <span>
                    ICELAND TRANSFER
                    <small>YOUR JOURNEY, OUR DRIVE</small>
                </span>
            </a>

            <p>
                Private journeys through Iceland, thoughtfully arranged around your group.
            </p>
        </div>

        <div>
            <h4>Explore</h4>
            <a href="tours.html">Day Tours</a>
            <a href="tours.html#multi">Multi-Day Tours</a>
            <a href="airport-transfers.html">Airport Transfers</a>
            <a href="booking.html">All Route Transfers</a>
            <a href="custom-tours.html">Custom Itinerary</a>
        </div>

        <div>
            <h4>Information</h4>
            <a href="about.html">About Us</a>
            <a href="contact.html">Contact</a>
            <a href="faq.html">FAQs</a>
            <a href="terms.html">Booking Terms</a>
            <a href="cancellation.html">Cancellation</a>
            <a href="privacy.html">Privacy</a>
        </div>

        <div>
            <h4>Contact</h4>
            <a href="tel:+3548333707">+354 833 3707</a>
            <a href="https://wa.me/3548333707">WhatsApp</a>
            <a href="https://instagram.com/mazenshtay">Instagram</a>
        </div>

        <div class="copyright">
            © <span id="year"></span> ICELAND TRANSFER. All rights reserved.
        </div>

    </footer>`;

    // INSERT HEADER AND FOOTER
    document.body.insertAdjacentHTML('afterbegin', nav);
    document.body.insertAdjacentHTML('beforeend', footer);

    const year = document.getElementById('year');

    if (year) {
        year.textContent = new Date().getFullYear();
    }

    // MOBILE MENU
    const menu = document.querySelector('.menu-toggle');
    const navigation = document.querySelector('.site-header nav');

    menu?.addEventListener('click', () => {
        navigation?.classList.toggle('open');
    });

    // TOUR DROPDOWN
    const tourToggle = document.querySelector('.nav-dropdown-toggle');
    const tourDropdown = document.querySelector('.nav-dropdown');

    tourToggle?.addEventListener('click', () => {
        tourDropdown?.classList.toggle('active');
    });

    // CLOSE DROPDOWN WHEN CLICKING OUTSIDE
    document.addEventListener('click', event => {
        if (tourDropdown && !tourDropdown.contains(event.target)) {
            tourDropdown.classList.remove('active');
        }
    });

    // TOUR CARDS
    const cards = list => list.map(t => `
        <a class="tour-card" href="tour.html?id=${t.id}">

            <div class="tour-image">
                <img src="${t.image}" alt="${t.name}" loading="lazy">
                <span>
                    ${t.kind === 'multi' ? 'MULTI-DAY' : 'PRIVATE DAY TOUR'}
                </span>
            </div>

            <div class="tour-card-body">

                <div class="tour-meta">
                    ${t.duration} <b>·</b> Private experience
                </div>

                <h3>${t.name}</h3>

                <p>${t.stops.slice(0, 3).join(' · ')}</p>

                <div class="tour-card-bottom">
                    <span>
                        From <strong>${money(t.from)}</strong>
                    </span>

                    <i>Discover tour ↗</i>
                </div>

            </div>

        </a>
    `).join('');

    // RENDER TOUR GRIDS
    document.querySelectorAll('[data-tour-grid]').forEach(grid => {
        const kind = grid.dataset.tourGrid;

        grid.innerHTML = cards(
            tours.filter(t => kind === 'all' || t.kind === kind)
        );
    });

    // TOUR GALLERIES
    const galleryMap = {
        'golden-circle': [
            'Thingvellir.jpg',
            'Gullfoss-Waterfall.jpg',
            'Secret-Lagoon.jpg',
            'golden-circle.jpg'
        ],

        'south-coast': [
            'Reynisfjara-Beach.jpg',
            'Vik-i-Myrdal.jpg',
            'waterfall.jpg',
            'glacier.jpg'
        ],

        'snaefellsnes': [
            'Grundarfjordur.jpg',
            'Olafsvik.jpg',
            'Fjadrargljufur-Canyon.jpg',
            'iceland-adventure.jpg'
        ],

        'northern-lights': [
            'northern-lights.jpg',
            'iceland-road.jpg',
            'mountian-road.jpg',
            'home-hero.jpg'
        ],

        'golden-blue-lagoon': [
            'Thingvellir.jpg',
            'Gullfoss-Waterfall.jpg',
            'Secret-Lagoon.jpg',
            'blue-lagoon.jpg'
        ],

        'south-glacier-lagoon': [
            'Reynisfjara-Beach.jpg',
            'Vik-i-Myrdal.jpg',
            'Jokulsarlon.jpg',
            'glacier.jpg'
        ],

        '2-day-south-glacier': [
            'south-coast.jpg',
            'Reynisfjara-Beach.jpg',
            'Jokulsarlon.jpg',
            'glacier.jpg'
        ],

        '3-day-golden-south': [
            'Thingvellir.jpg',
            'Gullfoss-Waterfall.jpg',
            'waterfall.jpg',
            'Jokulsarlon.jpg'
        ],

        '4-day-highlights': [
            'golden-circle.jpg',
            'south-coast.jpg',
            'Reynisfjara-Beach.jpg',
            'Jokulsarlon.jpg'
        ],

        '5-day-complete': [
            'Thingvellir.jpg',
            'Gullfoss-Waterfall.jpg',
            'Reynisfjara-Beach.jpg',
            'Jokulsarlon.jpg'
        ]
    };

    // TOUR DETAILS PAGE
    const detail = document.querySelector('[data-tour-detail]');

    if (detail) {

        const id = new URLSearchParams(location.search).get('id');
        const t = tours.find(x => x.id === id);

        if (!t) {
            detail.innerHTML = `
                <div class="container section">
                    <h1>Tour not found</h1>
                    <a class="button" href="tours.html">Browse tours</a>
                </div>
            `;

            return;
        }

        document.title = `${t.name} | Iceland Transfer`;

        // GALLERY
        const gallery = (galleryMap[t.id] || [t.image])
            .map((src, i) => `
                <figure>
                    <img
                        src="images/${src}"
                        alt="${t.name} — Iceland stop ${i + 1}"
                        loading="lazy"
                    >
                </figure>
            `).join('');

        // ITINERARY
        const itinerary = t.itinerary
            ? `
                <div class="itinerary">
                    ${t.itinerary.map(day => `
                        <section>
                            <span>${day[0]}</span>

                            <ul>
                                ${day[1].map(s => `<li>${s}</li>`).join('')}
                            </ul>
                        </section>
                    `).join('')}
                </div>
            `
            : `
                <ol class="stop-list">
                    ${t.stops.map(s => `<li>${s}</li>`).join('')}
                </ol>
            `;

        // BOOKING DETAILS
        detail.innerHTML = `

            <section
                class="detail-hero"
                style="--hero:url('${t.id === 'golden-circle' ? 'images/golden-circle.jpg' : t.image}')"
            >
                <div class="container">

                    <span class="eyebrow">
                        ${t.kind === 'multi'
                            ? 'MULTI-DAY PRIVATE JOURNEY'
                            : 'PRIVATE DAY TOUR'}
                    </span>

                    <h1>${t.name}</h1>
                    <span class="hero-tour-lable">PRIVATE TOUR</span>
                    <p>${t.duration} · Pickup from Reykjavík</p>

                </div>
            </section>

            <div class="container detail-layout">

                <main>

                    <span class="eyebrow">THE EXPERIENCE</span>

                    <h2>A considered way to discover Iceland.</h2>

                    <p class="lead">${t.intro}</p>

                    <div class="tour-duration">
                        <span>TOUR DURATION</span>
                        <strong>${t.duration}</strong>
                    </div>

                    <h3>${t.itinerary ? 'Tour itinerary' : 'Tour highlights'}</h3>

                    ${itinerary}

                    <h3>Places you will discover</h3>

                    <div class="stop-gallery">
                        ${gallery}
                    </div>

                    <h3>Included in your journey</h3>

                    <ul class="included">
                        <li>Private vehicle for your group</li>
                        <li>Professional driver</li>
                        <li>Pickup and drop-off in Reykjavík</li>
                        <li>Flexible itinerary and photo stops</li>
                    </ul>

                    <h3>Not included</h3>

                    <ul>
                        ${(t.notIncluded || [
                            'Food and drinks',
                            'Optional activities'
                        ]).map(s => `<li>${s}</li>`).join('')}
                    </ul>

                    ${t.note ? `<p class="note">${t.note}</p>` : ''}

                    ${t.season
                        ? `<p class="note">Seasonal availability: ${t.season}. Aurora sightings cannot be guaranteed.</p>`
                        : ''}

                </main>

                <aside class="booking-card">

                    <span class="eyebrow">PLAN YOUR TOUR</span>

                    <h2>Reserve your private experience</h2>

                    <p>
                        Choose your date, group size and vehicle to see the fixed tour price.
                    </p>

                    <form id="tourBooking">

                        <input type="hidden" name="tourId" value="${t.id}">

                        <label>
                            Start date
                            <input
                                type="date"
                                name="date"
                                required
                                min="${new Date().toISOString().slice(0, 10)}"
                            >
                        </label>

                        <label>
                            Pickup time
                            <select name="time" required>
                                <option value="">Choose a time</option>

                                ${(t.times || ['Flexible — to be confirmed'])
                                    .map(x => `<option>${x}</option>`).join('')}
                            </select>
                        </label>

                        <label>
                            Adult passengers
                            <select name="passengers" required></select>
                        </label>

                        <label>
                            Children travelling?
                            <select name="childrenCount" id="childrenCount">
                                <option value="0">No children</option>

                                ${Array.from({ length: 8 }, (_, i) => `
                                    <option value="${i + 1}">${i + 1}</option>
                                `).join('')}
                            </select>
                        </label>

                        <div id="childAges" class="child-ages"></div>

                        <div class="vehicle-options">

                            ${vehicles.map(v => `
                                <label class="vehicle-option">

                                    <input
                                        type="radio"
                                        name="vehicle"
                                        value="${v.id}"
                                        ${v.id === 'sedan' ? 'checked' : ''}
                                    >

                                    <span>
                                        <b>${v.name}</b>
                                        <small>${v.pax} · ${v.bags}</small>
                                    </span>

                                    <strong>${money(t.prices[v.id])}</strong>

                                </label>
                            `).join('')}

                        </div>

                        <label>
                            Pickup hotel / address
                            <input
                                name="pickup"
                                placeholder="Hotel name or Reykjavík address"
                                required
                            >
                        </label>

                        <label>
                            Country of residence
                            <input
                                name="country"
                                autocomplete="country-name"
                                placeholder="Your country"
                                required
                            >
                        </label>

                        <label>
                            Flight number
                            <input
                                name="flightNumber"
                                placeholder="If applicable"
                            >
                        </label>

                        <label>
                            Your name
                            <input
                                name="name"
                                autocomplete="name"
                                required
                            >
                        </label>

                        <label>
                            Email
                            <input
                                type="email"
                                name="email"
                                autocomplete="email"
                                required
                            >
                        </label>

                        <label>
                            Phone
                            <input
                                name="phone"
                                autocomplete="tel"
                                required
                            >
                        </label>

                        <label>
                            Notes
                            <textarea
                                name="notes"
                                rows="3"
                                placeholder="Special requests or child ages"
                            ></textarea>
                        </label>

                        <div class="total-line">
                            <span>Total for your group</span>
                            <strong id="tourTotal">${money(t.prices.sedan)}</strong>
                        </div>

                        <button class="button button-full" type="submit">
                            Send booking request →
                        </button>

                        <p class="fine-print">
                            Your request is subject to confirmation.
                            Payment is not collected by this form.
                        </p>

                        <div id="bookingMessage" role="status"></div>

                    </form>

                </aside>

            </div>
        `;

        // BOOKING FORM
        const form = document.getElementById('tourBooking');
        const total = document.getElementById('tourTotal');
        const pax = form.elements.passengers;
        const children = form.elements.childrenCount;
        const ageBox = document.getElementById('childAges');

        // UPDATE PASSENGERS AND PRICE
        const refresh = () => {

            const selectedVehicle = form.querySelector('[name=vehicle]:checked');

            if (!selectedVehicle) return;

            const v = selectedVehicle.value;
            const cap = t.capacity[v];

            const old = Number(pax.value) || 1;

            pax.innerHTML = Array.from({ length: cap }, (_, i) => `
                <option value="${i + 1}">${i + 1}</option>
            `).join('');

            pax.value = String(Math.min(old, cap));

            const childN = Number(children.value) || 0;

            if (ageBox.querySelectorAll('select').length !== childN) {

                ageBox.innerHTML = Array.from({ length: childN }, (_, i) => `
                    <label>
                        Child ${i + 1} age

                        <select name="childAges" required>
                            <option value="">Choose age</option>

                            ${Array.from({ length: 18 }, (_, a) => `
                                <option value="${a}">${a} years</option>
                            `).join('')}

                        </select>
                    </label>
                `).join('');
            }

            const remaining = Math.max(0, cap - Number(pax.value));

            [...children.options].forEach(o => {
                o.disabled = Number(o.value) > remaining;
            });

            if (Number(children.value) > remaining) {
                children.value = String(remaining);
            }

            total.textContent = money(t.prices[v]);

            form.querySelectorAll('.vehicle-option').forEach(el => {
                el.classList.toggle(
                    'selected',
                    el.querySelector('input').checked
                );
            });
        };

        form.addEventListener('change', refresh);

        refresh();

        // SUBMIT BOOKING
        form.addEventListener('submit', async e => {

            e.preventDefault();

            const btn = form.querySelector('button[type=submit]');
            const msg = document.getElementById('bookingMessage');

            const fd = new FormData(form);
            const v = fd.get('vehicle');

            if (
                Number(fd.get('passengers')) +
                Number(fd.get('childrenCount') || 0) >
                t.capacity[v]
            ) {
                const vehicleName = vehicles.find(x => x.id === v)?.name || v;

                msg.textContent =
                    `${vehicleName} accommodates up to ${t.capacity[v]} passengers. Please select a larger vehicle.`;

                return;
            }

            const payload = {
                tourId: t.id,
                tourName: t.name,
                tourType: t.kind,

                startDate: fd.get('date'),
                startTime: fd.get('time'),

                passengers: Number(fd.get('passengers')),
                childrenCount: Number(fd.get('childrenCount') || 0),

                childAges: fd.getAll('childAges').map(Number),

                country: fd.get('country'),
                flightNumber: fd.get('flightNumber'),

                vehicleType: v,

                pickupAddress: fd.get('pickup'),

                customer: {
                    name: fd.get('name'),
                    email: fd.get('email'),
                    phone: fd.get('phone')
                },

                notes: fd.get('notes'),

                totalPrice: Number(t.prices[v])
            };

            btn.disabled = true;
            btn.textContent = 'Sending…';
            msg.textContent = '';

            try {

                const apiBase = window.IT_API_BASE ||
                    'https://iceland-transfer-api.onrender.com/api';

                const r = await fetch(`${apiBase}/tour-bookings`, {
                    method: 'POST',

                    headers: {
                        'Content-Type': 'application/json'
                    },

                    body: JSON.stringify(payload)
                });

                const data = await r.json();

                if (!r.ok) {
                    throw new Error(
                        data.error || 'Unable to submit your request.'
                    );
                }

                msg.textContent =
                    `Thank you. Your request reference is ${data.booking?.booking_reference || data.booking_reference || 'received'}. Our team will contact you to confirm.`;

                form.reset();

                refresh();

            } catch (err) {

                msg.textContent =
                    `We could not submit your request online: ${err.message}. Please contact us by WhatsApp or email.`;

            } finally {

                btn.disabled = false;
                btn.textContent = 'Send booking request →';

            }

        });

    }

})();