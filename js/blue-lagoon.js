(() => {
    const base = {
        sedan: 105,
        suv: 115,
        electric: 115,
        minivan: 135,
        van: 140
    };

    const caps = {
        sedan: 3,
        suv: 4,
        electric: 3,
        minivan: 6,
        van: 8
    };

    const names = {
        sedan: 'Sedan',
        suv: 'SUV',
        electric: 'Electric',
        minivan: 'Mini Van',
        van: 'Van'
    };

    const money = n => '€' + Math.round(n);

    const grid = document.getElementById('lagoonFleet');
    const form = document.getElementById('lagoonForm');
    const total = document.getElementById('lagoonTotal');
    const status = document.getElementById('lagoonStatus');

    if (!grid || !form || !total || !status) {
        console.error('Blue Lagoon: Required page elements are missing.');
        return;
    }

    grid.innerHTML = Object.keys(base).map(key => `
        <article class="fleet-card">
            <h3>${names[key]}</h3>
            <p>Up to ${caps[key]} passengers</p>
            <strong style="font:500 30px Georgia;color:#293c2e">
                ${money(base[key])}
            </strong>
            <p>One way · per vehicle</p>
        </article>
    `).join('');

    const refresh = () => {
        const vehicle = form.elements.vehicle.value;
        const tripType = form.elements.tripType.value;

        if (!base[vehicle]) return;

        total.textContent = money(
            base[vehicle] * (tripType === 'round-trip' ? 2 : 1)
        );
    };

    form.addEventListener('change', refresh);
    refresh();

    form.addEventListener('submit', async event => {
        event.preventDefault();

        const data = Object.fromEntries(new FormData(form));
        const submitButton = form.querySelector('[type="submit"]');

        if (submitButton?.disabled) return;

        if (!caps[data.vehicle]) {
            status.textContent = 'Please select a valid vehicle.';
            return;
        }

        if (Number(data.passengers) > caps[data.vehicle]) {
            status.textContent =
                `${names[data.vehicle]} seats up to ${caps[data.vehicle]} passengers.`;
            return;
        }

        if (Number(data.passengers) < 1) {
            status.textContent = 'Please select a valid passenger count.';
            return;
        }

        if (!data.name || !data.email || !data.phone) {
            status.textContent = 'Please complete your contact details.';
            return;
        }

        status.textContent = 'Sending request…';

        if (submitButton) submitButton.disabled = true;

        try {
            const response = await fetch(
                `${window.IT_API_BASE || 'https://iceland-transfer-api-final.onrender.com/api'}/tour-bookings`,
                {
                    method: 'POST',

                    headers: {
                        'Content-Type': 'application/json'
                    },

                    body: JSON.stringify({
                        tourId: 'blue-lagoon-transfer',
                        tourName: 'Blue Lagoon Private Transfer',
                        tourType: 'transfer',

                        startDate: data.date,
                        startTime: data.time,

                        passengers: Number(data.passengers),
                        vehicleType: data.vehicle,

                        pickupAddress: data.address,

                        transferDirection:
                            `${data.origin} to Blue Lagoon`,

                        tripType: data.tripType,

                        customer: {
                            name: data.name,
                            email: data.email,
                            phone: data.phone
                        },

                        notes: `Flight: ${data.flight || 'N/A'}`
                    })
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.error || 'Request could not be completed.'
                );
            }

            const reference =
                result.booking?.booking_reference ||
                result.booking_reference ||
                'received';

            status.textContent =
                `Request received successfully! Reference: ${reference}. Our team will contact you.`;

            form.reset();
            refresh();

        } catch (error) {
            status.textContent =
                `Online request failed: ${error.message}. Please contact us by WhatsApp.`;

        } finally {
            if (submitButton) submitButton.disabled = false;
        }
    });
})();