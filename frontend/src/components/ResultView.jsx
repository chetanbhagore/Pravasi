import React from 'react';
import { LABEL_COPY, STATUS_COPY, WARNING_COPY } from '../copy.js';

function StepDot({ type }) {
  const cls = type === 'BUS' ? 'bus' : type === 'AUTO' ? 'auto' : '';
  const icon = type === 'BUS' ? 'B' : type === 'AUTO' ? 'A' : '';
  return (
    <span className={`step-dot ${cls}`} aria-hidden="true">
      {icon}
    </span>
  );
}

export default function ResultView({
  planData,
  onMakeCard,
  cardLoading,
  onReadPlan,
  speaking,
  ttsSupported,
}) {
  if (!planData) return null;

  const statusInfo = STATUS_COPY[planData.status] || STATUS_COPY.OK;
  const isBusMain = planData.main.mode === 'BUS';
  const showSwitch = isBusMain && Boolean(planData.switchAt);
  const backup = planData.backup;
  const mapLinks = planData.map;

  return (
    <section aria-label="Journey plan result">
      {planData.sample && (
        <div className="sample-banner" role="note">
          ही नमुना माहिती आहे · Sample data — routes, times and fares below are not field-verified yet.
        </div>
      )}

      <div className={`result-status status-${planData.status}`}>
        <span className="status-pill">{statusInfo.badge}</span>
        <p className="status-title-mr">{statusInfo.titleMr}</p>
        <p className="status-title-en">{statusInfo.titleEn}</p>
      </div>

      <div className="time-summary">
        <div className="time-tile">
          <div className="time-tile-label">Leave by · निघा</div>
          <div className="time-tile-value">{planData.leaveBy}</div>
        </div>
        {planData.status === 'TOO_LATE' && planData.earliestArrival ? (
          <div className="time-tile late">
            <div className="time-tile-label">Earliest est. · अंदाज</div>
            <div className="time-tile-value">{planData.earliestArrival}</div>
          </div>
        ) : (
          <div className="time-tile">
            <div className="time-tile-label">Arrive by · पोहोचा</div>
            <div className="time-tile-value">{planData.arriveBy}</div>
          </div>
        )}
      </div>

      {showSwitch && (
        <div className="switch-hero" role="region" aria-label="Stop waiting deadline">
          <div className="switch-eyebrow">Stop waiting at · बसची वाट इथपर्यंत पाहा</div>
          <div className="switch-time">{planData.switchAt}</div>
          <p className="switch-copy-mr">
            बसची वाट {planData.switchAt} पर्यंत पाहा. बस आली नाही, तर रिक्षा घ्या.
          </p>
          <p className="switch-copy-en">
            If the bus has not arrived by {planData.switchAt}, stop waiting and switch to an auto
            {backup ? ` (estimated ₹${backup.fareRs}).` : '.'}
          </p>
        </div>
      )}

      {planData.warnings?.length > 0 && (
        <div aria-label="Warnings">
          {planData.warnings.map((code) => {
            const info = WARNING_COPY[code] || { title: code, detail: '' };
            return (
              <div key={code} className="warning-card" role="note">
                <strong>{info.title}</strong>
                {info.detail}
              </div>
            );
          })}
        </div>
      )}

      <div className="panel">
        <h2 className="panel-heading">
          {isBusMain ? 'Main plan (Bus)' : 'Main plan (Auto)'} · अंदाज भाडे ₹{planData.main.fareRs}
        </h2>

        <div className="timeline">
          {planData.main.steps.map((step, idx) => {
            const labelInfo = LABEL_COPY[step.label] || LABEL_COPY.UNKNOWN;
            const insertForkAfter = isBusMain && backup && step.type === 'BUS';
            return (
              <React.Fragment key={`${step.type}-${idx}`}>
                <div className="timeline-step">
                  <StepDot type={step.type} />
                  <p className="step-title-mr">{step.title.mr}</p>
                  <p className="step-title-en">
                    {step.title.en} · {step.minutes} min
                  </p>
                  {step.note && (
                    <p className="step-note">
                      खूण / Note: {step.note.mr} ({step.note.en})
                    </p>
                  )}
                  <div className="step-meta">
                    <span className={`label-tag ${step.label}`} title={labelInfo.hint}>
                      {labelInfo.text}
                    </span>
                    <span>Checked: {planData.checkedAt}</span>
                  </div>
                </div>

                {insertForkAfter && (
                  <div className="fork-box" aria-label="Backup auto option">
                    <p className="fork-heading">
                      Backup plan · पर्यायी रिक्षा (switch at {planData.switchAt})
                    </p>
                    <p className="fork-detail">
                      Auto estimate: ₹{backup.fareRs} · ~{backup.findMin} min to find + ~{backup.rideMin} min ride.
                    </p>
                    <div className="step-meta">
                      <span className={`label-tag ${backup.label}`}>{backup.label}</span>
                      <span>Checked: {planData.checkedAt}</span>
                    </div>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>

        <p className="small-note">
          TIMETABLE = recorded schedule (not real-time arrival). ESTIMATE = approximate, not a promise.
        </p>

        {(mapLinks?.googleMapsUrl || mapLinks?.walkToStopUrl || mapLinks?.backupMapsUrl) && (
          <div className="map-links" aria-label="Google Maps links">
            {mapLinks.googleMapsUrl && (
              <a
                className="map-link"
                href={mapLinks.googleMapsUrl}
                target="_blank"
                rel="noreferrer"
              >
                {isBusMain ? 'Open bus route in Google Maps' : 'Open auto route in Google Maps'}
              </a>
            )}
            {mapLinks.walkToStopUrl && (
              <a
                className="map-link"
                href={mapLinks.walkToStopUrl}
                target="_blank"
                rel="noreferrer"
              >
                Walk to bus stop in Google Maps
              </a>
            )}
            {mapLinks.backupMapsUrl && (
              <a
                className="map-link"
                href={mapLinks.backupMapsUrl}
                target="_blank"
                rel="noreferrer"
              >
                Open backup auto route in Google Maps
              </a>
            )}
          </div>
        )}

        <div className="btn-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={onMakeCard}
            disabled={cardLoading}
          >
            {cardLoading ? 'Creating Marathi card…' : 'Make card · साथी कार्ड बनवा'}
          </button>

          {ttsSupported && (
            <button type="button" className="btn btn-secondary" onClick={onReadPlan}>
              {speaking ? 'Stop reading · थांबवा' : 'Read plan aloud · प्लॅन ऐका'}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
