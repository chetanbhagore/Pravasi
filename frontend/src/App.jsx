import React, { useEffect, useState } from 'react';
import { MapPin, Navigation } from 'lucide-react';
import { getPlaces, parse, plan, card } from './api.js';
import PlanForm from './components/PlanForm.jsx';
import PlanResult from './components/PlanResult.jsx';
import CardPreview from './components/CardPreview.jsx';
import CardPage from './components/CardPage.jsx';

const INITIAL_FORM = {
  from: 'home',
  to: 'station',
  arriveBy: '10:00',
  lessWalking: false,
  maxFare: '',
  now: '',
};

const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true';

export default function App() {
  if (window.location.pathname === '/card') {
    return <CardPage />;
  }

  const [places, setPlaces] = useState([]);
  const [placesLoading, setPlacesLoading] = useState(true);
  const [placesError, setPlacesError] = useState('');

  const [text, setText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState('');

  const [form, setForm] = useState(INITIAL_FORM);
  const [activeFilter, setActiveFilter] = useState('cheapest');
  const [missingFields, setMissingFields] = useState([]);

  const [planning, setPlanning] = useState(false);
  const [planError, setPlanError] = useState('');
  const [planResult, setPlanResult] = useState(null);

  const [makingCard, setMakingCard] = useState(false);
  const [cardError, setCardError] = useState('');
  const [cardData, setCardData] = useState(null);

  const loadPlaces = async () => {
    setPlacesLoading(true);
    setPlacesError('');
    try {
      const data = await getPlaces();
      setPlaces(Array.isArray(data) ? data : []);
    } catch (err) {
      setPlacesError(err.message || 'Could not load places.');
    } finally {
      setPlacesLoading(false);
    }
  };

  useEffect(() => {
    loadPlaces();
  }, []);

  const handleFormChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setMissingFields((prev) => prev.filter((item) => item !== field));
    setPlanError('');
  };

  const handleSwapPlaces = () => {
    setForm((prev) => ({
      ...prev,
      from: prev.to,
      to: prev.from,
    }));
    setPlanError('');
  };

  const handleApplyFilter = (filterKey) => {
    setActiveFilter(filterKey);
    if (filterKey === 'cheapest') {
      setForm((prev) => ({ ...prev, lessWalking: false, maxFare: '50' }));
    } else if (filterKey === 'less_walk') {
      setForm((prev) => ({ ...prev, lessWalking: true, maxFare: '' }));
    } else if (filterKey === 'budget_150') {
      setForm((prev) => ({ ...prev, lessWalking: false, maxFare: '150' }));
    }
  };

  const handleFillDetails = async () => {
    setParsing(true);
    setParseError('');
    try {
      const parsed = await parse(text);
      setForm((prev) => ({
        ...prev,
        from: parsed.from ?? '',
        to: parsed.to ?? '',
        arriveBy: parsed.arriveBy ?? '',
        lessWalking: Boolean(parsed.lessWalking),
        maxFare: parsed.maxFare != null ? String(parsed.maxFare) : '',
      }));
      if (parsed.lessWalking) {
        setActiveFilter('less_walk');
      }
      setMissingFields(Array.isArray(parsed.missing) ? parsed.missing : []);
    } catch (err) {
      setParseError(err.message || 'Could not fill details.');
    } finally {
      setParsing(false);
    }
  };

  const buildPlanPayload = (overrideForm = form) => {
    const trimmedFare = String(overrideForm.maxFare).trim();
    const parsedFare = trimmedFare === '' ? null : Number.parseInt(trimmedFare, 10);
    const payload = {
      from: overrideForm.from,
      to: overrideForm.to,
      arriveBy: overrideForm.arriveBy,
      lessWalking: Boolean(overrideForm.lessWalking),
      maxFare: Number.isNaN(parsedFare) ? null : parsedFare,
    };
    if (overrideForm.now && overrideForm.now.trim() !== '') {
      payload.now = overrideForm.now.trim();
    }
    return payload;
  };

  const handleShowPlan = async () => {
    const missing = [];
    if (!form.from) missing.push('from');
    if (!form.to) missing.push('to');
    if (!form.arriveBy) missing.push('arriveBy');

    if (missing.length > 0) {
      setMissingFields(missing);
      setPlanError('Please fill the highlighted fields.');
      return;
    }

    setPlanning(true);
    setPlanError('');
    setCardData(null);
    setCardError('');
    try {
      const res = await plan(buildPlanPayload());
      setPlanResult(res);
    } catch (err) {
      setPlanError(err.message || 'Could not get a plan. Try again.');
    } finally {
      setPlanning(false);
    }
  };

  const handleMakeCard = async () => {
    setMakingCard(true);
    setCardError('');
    try {
      const res = await card(buildPlanPayload());
      setCardData(res);
    } catch (err) {
      setCardError(err.message || 'Could not make the card. Try again.');
    } finally {
      setMakingCard(false);
    }
  };

  return (
    <div>
      <header className="topbar">
        <div className="topbar-inner">
          <a href="/" className="brand">
            <span className="brand-mark" aria-hidden="true">
              <Navigation size={16} />
            </span>
            <div>
              <div className="brand-name">Pravasi · नक्की पोहोचा</div>
              <div className="brand-sub">Stop-waiting &amp; backup transit planner</div>
            </div>
          </a>

          <div className="topbar-meta">
            <span className="meta-tag">
              <MapPin size={12} />
              Chhatrapati Sambhajinagar
            </span>
            <span className="meta-tag">{USE_MOCKS ? 'Sample Mode' : 'API Connected'}</span>
          </div>
        </div>
      </header>

      <main className="page-container">
        <div className="workspace-grid">
          <PlanForm
            places={places}
            placesLoading={placesLoading}
            placesError={placesError}
            onRetryPlaces={loadPlaces}
            text={text}
            onTextChange={setText}
            onFillDetails={handleFillDetails}
            parsing={parsing}
            parseError={parseError}
            form={form}
            onFormChange={handleFormChange}
            onSwapPlaces={handleSwapPlaces}
            activeFilter={activeFilter}
            onApplyFilter={handleApplyFilter}
            missingFields={missingFields}
            onShowPlan={handleShowPlan}
            planning={planning}
            planError={planError}
          />

          <div>
            <PlanResult
              result={planResult}
              onMakeCard={handleMakeCard}
              makingCard={makingCard}
              cardError={cardError}
            />
            <CardPreview cardData={cardData} onClose={() => setCardData(null)} />
          </div>
        </div>
      </main>
    </div>
  );
}
