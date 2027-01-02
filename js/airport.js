(() => {
  const form = document.getElementById('airportForm');
  if (!form) return;

  // The visible airport price table is the single source of truth.
  const vehicleIds = {
    'sedan': 'sedan',
    'electric': 'electric',
    'suv': 'suv',
    'mini van': 'minivan',
    'van': 'van'
  };
  const vehicleNames = {
    sedan: 'Sedan', electric: 'Electric', suv: 'SUV', minivan: 'Mini Van', van: 'Van'
  };
  const capacities = { sedan: 3, electric: 3, suv: 4, minivan: 6, van: 8 };
  const luggageLimits = { sedan: 3, electric: 3, suv: 4, minivan: 6, van: 8 };
  const money = value => `€${Number(value).toLocaleString('en-IE', { maximumFractionDigits: 0 })}`;
  const parsePrice = text => Number(String(text).replace(/[^0-9.]/g, ''));

  const tableRows = [...document.querySelectorAll('.airport-price-table tbody tr')];
  const prices = {};
  tableRows.forEach(row => {
    const cells = [...row.querySelectorAll('td')];
    if (cells.length < 5) return;
    const id = vehicleIds[cells[0].textContent.trim().toLowerCase()];
    const oneWay = parsePrice(cells[3].textContent);
    const roundTrip = parsePrice(cells[4].textContent);
    if (id && Number.isFinite(oneWay) && Number.isFinite(roundTrip)) {
      prices[id] = { oneWay, roundTrip };
    }
  });

  const vehicleSelect = form.elements.vehicle;
  const tripType = form.elements.tripType;
  const passengerSelect = form.elements.passengers;
  const luggageSelect = form.elements.luggage;
  const totalElement = document.getElementById('airportTotal');
  const status = document.getElementById('airportStatus');
  const returnFields = [...form.querySelectorAll('.return-field')];
  let currentTotal = 0;

  // Vehicle selector shows names only. All fares come exclusively from the price table above.

  const refresh = () => {
    const vehicle = vehicleSelect.value;
    const isRoundTrip = tripType.value === 'round-trip';
    const priceRow = prices[vehicle];
    const capacity = capacities[vehicle];
    const previousPassengers = Number(passengerSelect.value) || 1;

    passengerSelect.innerHTML = Array.from({ length: capacity }, (_, index) => {
      const count = index + 1;
      return `<option value="${count}">${count}</option>`;
    }).join('');
    passengerSelect.value = String(Math.min(previousPassengers, capacity));

    [...luggageSelect.options].forEach(option => {
      option.disabled = Number(option.value) > luggageLimits[vehicle];
    });
    if (Number(luggageSelect.value) > luggageLimits[vehicle]) {
      luggageSelect.value = String(luggageLimits[vehicle]);
    }

    returnFields.forEach(field => {
      field.style.display = isRoundTrip ? '' : 'none';
      const input = field.querySelector('input');
      if (input) input.required = isRoundTrip;
    });

    // Read the exact one-way OR round-trip amount from the matching table column.
    currentTotal = isRoundTrip ? priceRow.roundTrip : priceRow.oneWay;
    totalElement.textContent = money(currentTotal);
  };

  form.addEventListener('change', refresh);
  refresh();

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));

    if (data.tripType === 'round-trip' && (!data.returnDate || !data.returnTime)) {
      status.textContent = 'Please enter your return date and pickup time.';
      return;
    }
    if (data.tripType === 'round-trip' && new Date(`${data.returnDate}T${data.returnTime}`) <= new Date(`${data.date}T${data.time}`)) {
      status.textContent = 'The return date and time must be after the first pickup.';
      return;
    }
    if (Number(data.passengers) > capacities[data.vehicle] || Number(data.luggage) > luggageLimits[data.vehicle]) {
      status.textContent = `${vehicleNames[data.vehicle]} accommodates up to ${capacities[data.vehicle]} passengers and ${luggageLimits[data.vehicle]} luggage items. Please adjust your selection.`;
      return;
    }

    status.textContent = 'Sending request…';
    try {
      const response = await fetch(`${window.IT_API_BASE || 'https://iceland-transfer-api-final.onrender.com/api'}/tour-bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tourId: 'airport-transfer',
          tourName: 'Private Airport Transfer',
          tourType: 'transfer',
          startDate: data.date,
          startTime: data.time,
          passengers: Number(data.passengers),
          vehicleType: data.vehicle,
          pickupAddress: data.address,
          flightNumber: data.flight,
          transferDirection: data.direction,
          tripType: data.tripType,
          returnDate: data.returnDate || null,
          returnTime: data.returnTime || null,
          returnAddress: data.returnAddress || null,
          returnFlight: data.returnFlight || null,
          luggage: Number(data.luggage),
          notes: '',
          customer: { name: data.name, email: data.email, phone: data.phone },
          totalPrice: currentTotal
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Request failed');
      status.textContent = `Request received. Reference: ${result.booking?.booking_reference || result.booking_reference || 'received'}. Our team will contact you.`;
      form.reset();
      refresh();
    } catch (error) {
      status.textContent = `Online request failed: ${error.message}. Please contact us by WhatsApp.`;
    }
  });
})();
