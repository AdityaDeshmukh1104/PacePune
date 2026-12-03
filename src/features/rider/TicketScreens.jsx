import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { FARES, MAX_PASSENGERS, OFFICIAL_TICKETS, toClock, toDate } from './model.js';
import { Button, Empty, Panel, RiderPage, Row, Section, Tabs, downloadText, fareDisplay } from './ui.jsx';

const METHODS = ['UPI', 'Debit or credit card'];

function Wallet({ app }) {
  const { walletTab: tab, setWalletTab: setTab } = app;
  const tickets = app.rider.tickets.filter((ticket) => (ticket.expiresAt > app.now) === (tab === 'Active'));
  return <RiderPage title={tab === 'Past' ? 'Ticket history' : 'Your tickets'} subtitle="Keep your demo tickets and receipts in one place."
    back={() => app.go(app.walletBack)} footer={<Button onClick={app.beginTicket}>Buy a ticket</Button>}>
    <Tabs items={['Active', 'Past']} value={tab} onChange={setTab} label="Ticket status" />
    {!tickets.length && <Empty title={tab === 'Past' ? 'No past tickets' : 'No active demo tickets'}>
      <p>For travel, buy a valid ticket from the operator.</p>
      <a className="rider-link" href={OFFICIAL_TICKETS} target="_blank" rel="noreferrer">Open Apli PMPML ↗</a>
    </Empty>}
    <div className="rider-stack rider-space">{tickets.map((ticket) => <Panel key={ticket.id}>
      <Row title={ticket.product} detail={ticket.trip.from.name + ' → ' + ticket.trip.to.name}
        icon={fareDisplay(ticket.amount)} end={<span className="rider-badge">DEMO</span>} onClick={() => app.openTicket(ticket.id, 'pass')} />
      <Row title="Payment receipt" detail={toDate(ticket.createdAt)} onClick={() => app.openTicket(ticket.id, 'pass', 'receipt')} />
    </Panel>)}</div>
  </RiderPage>;
}

function FareChooser({ app }) {
  const { draft, setDraft, go, ticketTrip } = app;
  const total = FARES[draft.fare].amount * draft.quantity;
  return <RiderPage title="Choose your fare" subtitle={ticketTrip.from.name + ' → ' + ticketTrip.to.name}
    back={() => go(app.fareBack)} footer={<Button onClick={() => go('checkout')}>{'Continue · ' + fareDisplay(total)}</Button>}>
    <p className="rider-callout">Demo fare preview. These prices and tickets are for testing.</p>
    <Section title="Fare type"><Panel>
      {Object.entries(FARES).map(([id, fare]) => <label className="rider-row" key={id}>
        <span className="rider-row-label"><strong>{fare.name}</strong><small>{fareDisplay(fare.amount)} per rider</small></span>
        <input type="radio" className="rider-row-selection" name="fare" checked={draft.fare === id}
          onChange={() => setDraft((current) => ({ ...current, fare: id }))} />
      </label>)}
    </Panel></Section>
    <Section title="Passengers"><Panel className="rider-padded">
      <div className="rider-split"><span>Adult passengers</span><div className="rider-stepper">
        <button type="button" className="rider-icon-button" aria-label="Remove passenger" disabled={draft.quantity <= 1}
          onClick={() => setDraft((current) => ({ ...current, quantity: Math.max(1, current.quantity - 1) }))}>−</button>
        <strong aria-live="polite">{draft.quantity}</strong>
        <button type="button" className="rider-icon-button" aria-label="Add passenger" disabled={draft.quantity >= MAX_PASSENGERS}
          onClick={() => setDraft((current) => ({ ...current, quantity: Math.min(MAX_PASSENGERS, current.quantity + 1) }))}>+</button>
      </div></div>
    </Panel></Section>
  </RiderPage>;
}

function PaymentOptions({ value, onChange }) {
  return <Panel>{METHODS.map((method) => <label className="rider-row" key={method}>
    <span className="rider-row-label"><strong>{method}</strong><small>Demo preference only</small></span>
    <input type="radio" className="rider-row-selection" name="payment" checked={value === method} onChange={() => onChange(method)} />
  </label>)}</Panel>;
}

function Checkout({ app }) {
  const { go, draft, checkoutMethod, setCheckoutMethod } = app;
  const total = FARES[draft.fare].amount * draft.quantity;
  return <RiderPage title="Checkout" subtitle={draft.quantity + ' adult · ' + FARES[draft.fare].name} back={() => go('fare')}
    footer={<Button onClick={app.completeCheckout}>{'Create demo ticket · ' + fareDisplay(total)}</Button>}>
    <Panel className="rider-padded"><h2>Demo total</h2><strong className="rider-amount">{fareDisplay(total)}</strong></Panel>
    <Section title="Payment method"><PaymentOptions value={checkoutMethod} onChange={setCheckoutMethod} /></Section>
    <p className="rider-callout">No money is collected and no payment details are entered.</p>
    <Button secondary onClick={() => go('payment-failure')}>Preview interrupted checkout</Button>
  </RiderPage>;
}

function PaymentFailure({ app }) {
  const [checked, setChecked] = useState(false);
  return <RiderPage title="Payment incomplete" subtitle="This is a demo interruption. You can retry safely." back={() => app.go('checkout')}
    footer={<Button onClick={() => app.go('checkout')}>Return to checkout</Button>}>
    <Panel className="rider-padded"><h2>{checked ? 'No payment recorded' : 'Checkout interrupted'}</h2>
      <p className="rider-meta">{checked ? 'You can change method or complete the demo checkout.' : 'Check the status before retrying.'}</p>
      <Button secondary onClick={() => setChecked(true)}>Check payment status</Button>
    </Panel>
  </RiderPage>;
}

function TicketCode({ ticket, full }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let live = true;
    // The QR deliberately encodes a demo reference only, with no operator credentials or image.
    QRCode.toDataURL('PACE PUNE DEMO — NOT VALID FOR TRAVEL — ' + ticket.id, {
      width: 290, margin: 2, color: { dark: '#123428', light: '#ffffff' }
    }).then((url) => { if (live) setSrc(url); }).catch(() => {});
    return () => { live = false; };
  }, [ticket.id]);
  return <div className={'rider-code rider-padded ' + (full ? 'rider-code--full' : '')}>
    {src && <img src={src} width={full ? 182 : 128} height={full ? 182 : 128} alt="Demo ticket QR code" />}
    <strong>{ticket.id}</strong>
    <em>DEMO · NOT VALID FOR TRAVEL</em>
  </div>;
}

function TicketDetail({ app, view }) {
  const ticket = app.rider.tickets.find(({ id }) => id === app.ticketId);
  const [shareStatus, setShareStatus] = useState('');
  if (!ticket) return <RiderPage title="Your ticket" back={() => app.go('pass')}><Empty title="Ticket unavailable" /></RiderPage>;
  const back = () => app.go(view ? 'ticket' : app.ticketBack);
  const route = ticket.trip.from.name + ' → ' + ticket.trip.to.name;
  const expired = ticket.expiresAt <= app.now;
  const receipt = ['PACE PUNE DEMO RECEIPT · NO PAYMENT COLLECTED', ticket.id, route, toDate(ticket.createdAt),
    ticket.product + ' · ' + ticket.riderCount + ' adult', 'Demo total ' + fareDisplay(ticket.amount), 'Selected payment method: ' + ticket.method].join('\n');

  if (view === 'scan') return <RiderPage title="Ticket code" subtitle="Use this screen to preview ticket inspection." back={back}
    footer={<Button secondary onClick={back}>Back to ticket</Button>}>
    <Panel><TicketCode key={ticket.id} ticket={ticket} full /></Panel>
  </RiderPage>;

  if (view === 'receipt') return <RiderPage title="Payment receipt" subtitle="Demo checkout · No payment collected" back={back}
    footer={<Button onClick={() => downloadText(ticket.id + '-receipt.txt', receipt)}>Save receipt</Button>}>
    <Panel>
      <Row title="Demo total" detail={fareDisplay(ticket.amount)} />
      <Row title="Journey" detail={route} />
      <Row title="Payment method" detail={ticket.method + ' · Demo preference'} />
      <Row title="Reference" detail={ticket.id} />
      <Row title="Created" detail={toDate(ticket.createdAt) + ' · ' + toClock(ticket.createdAt)} />
    </Panel>
  </RiderPage>;

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'Pace Pune demo receipt', text: receipt });
      else if (navigator.clipboard) {
        await navigator.clipboard.writeText(receipt);
        setShareStatus('Demo receipt copied.');
      } else downloadText(ticket.id + '-receipt.txt', receipt);
    } catch (error) {
      if (error.name !== 'AbortError') setShareStatus('Sharing is unavailable. Download the receipt instead.');
    }
  };
  return <RiderPage title="Your ticket" subtitle={expired ? 'Expired demo ticket' : 'Active demo ticket'} back={back}
    action={<Button secondary onClick={share}>Share</Button>}
    footer={<><Button onClick={() => app.go('ticket-scan')}>Open full-screen code</Button>
      <Button secondary onClick={() => app.go('receipt')}>Payment receipt</Button></>}>
    <article className="rider-ticket">
      <header className="rider-ticket-head rider-split"><div><small>PACE PUNE · DEMO</small><h2>{ticket.product}</h2></div>
        <span className="rider-badge">{fareDisplay(ticket.amount)}</span></header>
      <Row title={ticket.trip.from.name} detail="Origin" />
      <Row title={ticket.trip.to.name} detail="Destination" />
      <Row title={ticket.riderCount + ' adult'} detail={toDate(ticket.createdAt) + ' · Expires ' + toClock(ticket.expiresAt)} />
      <div className="rider-ticket-divider" />
      <TicketCode key={ticket.id} ticket={ticket} />
    </article>
    {shareStatus && <p role="status" className="rider-callout">{shareStatus}</p>}
  </RiderPage>;
}

function PaymentMethods({ app }) {
  return <RiderPage title="Payment methods" subtitle="Set a default for demo checkout." back={() => app.go('profile')}>
    <PaymentOptions value={app.rider.paymentMethod} onChange={(method) => app.change((state) => ({ ...state, paymentMethod: method }))} />
    <p className="rider-callout">This app stores a payment preference. For live payment use the operator’s app.</p>
    <a className="rider-link" href={OFFICIAL_TICKETS} target="_blank" rel="noreferrer">Official Apli PMPML tickets ↗</a>
  </RiderPage>;
}

export const ticketScreens = {
  pass: Wallet, fare: FareChooser, checkout: Checkout, 'payment-failure': PaymentFailure, ticket: TicketDetail,
  'ticket-scan': (props) => <TicketDetail {...props} view="scan" />, receipt: (props) => <TicketDetail {...props} view="receipt" />,
  'payment-methods': PaymentMethods
};
