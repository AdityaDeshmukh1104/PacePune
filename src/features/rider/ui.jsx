import { createContext, useContext } from 'react';
import { BackIcon, BusIcon, MetroIcon, SavedIcon } from '../../components/Icons.jsx';

const words = {
  'Explore Pace Pune': ['Pace Pune खोजें', 'Pace Pune पाहा'],
  'Home': ['होम', 'मुख्यपृष्ठ'],
  'Live map': ['लाइव नक्शा', 'थेट नकाशा'],
  'Service alerts': ['सेवा सूचनाएँ', 'सेवा सूचना'],
  'Nearby stops': ['पास के स्टॉप', 'जवळचे थांबे'],
  'Bus timetable': ['बस समय-सारणी', 'बस वेळापत्रक'],
  'Trip planner': ['यात्रा योजना', 'प्रवास नियोजन'],
  'Find routes': ['मार्ग खोजें', 'मार्ग शोधा'],
  'Use this stop': ['यह स्टॉप चुनें', 'हा थांबा निवडा'],
  'Search': ['खोजें', 'शोधा'],
  'From': ['से', 'पासून'],
  'To': ['तक', 'पर्यंत'],
  'Saved': ['सहेजे गए', 'जतन केलेले'],
  'Saved routes': ['सहेजे हुए मार्ग', 'जतन केलेले मार्ग'],
  'Saved places': ['सहेजे हुए स्थान', 'जतन केलेली ठिकाणे'],
  'Routes': ['मार्ग', 'मार्ग'],
  'Places': ['स्थान', 'ठिकाणे'],
  'Profile': ['प्रोफ़ाइल', 'प्रोफाइल'],
  'Edit profile': ['प्रोफ़ाइल बदलें', 'प्रोफाइल बदला'],
  'Mobile sign-in': ['मोबाइल साइन इन', 'मोबाइल साइन इन'],
  'Verify your number': ['नंबर सत्यापित करें', 'क्रमांक पडताळा'],
  'Continue as guest': ['मेहमान के रूप में जारी रखें', 'पाहुणे म्हणून सुरू ठेवा'],
  'Continue': ['जारी रखें', 'पुढे जा'],
  'Get started': ['शुरू करें', 'सुरू करा'],
  'Settings': ['सेटिंग्स', 'सेटिंग्ज'],
  'Notifications': ['सूचनाएँ', 'सूचना'],
  'Accessibility': ['सुगम्यता', 'सुलभता'],
  'App language': ['ऐप की भाषा', 'अॅपची भाषा'],
  'Language': ['भाषा', 'भाषा'],
  'Apply language': ['भाषा लागू करें', 'भाषा लागू करा'],
  'Privacy': ['गोपनीयता', 'गोपनीयता'],
  'Offline data': ['ऑफ़लाइन डेटा', 'ऑफलाइन डेटा'],
  'Help centre': ['सहायता केंद्र', 'मदत केंद्र'],
  'Journey history': ['यात्रा इतिहास', 'प्रवास इतिहास'],
  'Resume journey': ['यात्रा जारी रखें', 'प्रवास सुरू ठेवा'],
  'Journey in progress': ['यात्रा जारी है', 'प्रवास सुरू आहे'],
  'Trip details': ['यात्रा विवरण', 'प्रवास तपशील'],
  'Start journey': ['यात्रा शुरू करें', 'प्रवास सुरू करा'],
  'Journey complete': ['यात्रा पूरी हुई', 'प्रवास पूर्ण'],
  'I’m at the stop': ['मैं स्टॉप पर हूँ', 'मी थांब्यावर आहे'],
  'I’m on board': ['मैं सवार हूँ', 'मी वाहनात आहे'],
  'Show my ticket': ['मेरा टिकट दिखाएँ', 'माझे तिकीट दाखवा'],
  'I’ve got off': ['मैं उतर गया हूँ', 'मी उतरलो आहे'],
  'I’ve arrived': ['मैं पहुँच गया हूँ', 'मी पोहोचलो आहे'],
  'Back to home': ['होम पर लौटें', 'मुख्यपृष्ठावर जा'],
  'Your tickets': ['आपके टिकट', 'तुमची तिकिटे'],
  'Buy a ticket': ['टिकट खरीदें', 'तिकीट खरेदी करा'],
  'Active': ['सक्रिय', 'सक्रिय'],
  'Past': ['पुराने', 'मागील'],
  'Choose your fare': ['किराया चुनें', 'भाडे निवडा'],
  'Checkout': ['चेकआउट', 'चेकआउट'],
  'Payment methods': ['भुगतान के तरीके', 'पेमेंट पद्धती'],
  'Payment incomplete': ['भुगतान अधूरा है', 'पेमेंट अपूर्ण आहे'],
  'Your ticket': ['आपका टिकट', 'तुमचे तिकीट'],
  'Ticket code': ['टिकट कोड', 'तिकीट कोड'],
  'Ticket history': ['टिकट इतिहास', 'तिकीट इतिहास'],
  'Payment receipt': ['भुगतान रसीद', 'पेमेंट पावती'],
  'Save changes': ['बदलाव सहेजें', 'बदल जतन करा'],
  'Remove': ['हटाएँ', 'काढा'],
  'Try again': ['फिर कोशिश करें', 'पुन्हा प्रयत्न करा'],
  'Cancel': ['रद्द करें', 'रद्द करा'],
  'Back': ['वापस', 'मागे'],
  'Done': ['हो गया', 'झाले']
};

export const Language = createContext('en');
export function useText() {
  const lang = useContext(Language);
  return (text) => words[text]?.[lang === 'hi' ? 0 : lang === 'mr' ? 1 : -1] || text;
}

export function RiderPage({ title, subtitle, back, action, children, footer, className = '' }) {
  const t = useText();
  return (
    <section className={'rider-page ' + className}>
      <header className="rider-top">
        {back && <button type="button" className="rider-icon-button" onClick={back} aria-label={t('Back')}><BackIcon size={18} /></button>}
        <div className="rider-top-action">{action}</div>
      </header>
      <main className="rider-body">
        <div className="rider-intro">
          <h1>{t(title)}</h1>
          {subtitle && <p>{t(subtitle)}</p>}
        </div>
        {children}
      </main>
      {footer && <footer className="rider-footer">{footer}</footer>}
    </section>
  );
}

export function Button({ children, secondary = false, className = '', ...props }) {
  const t = useText();
  return <button type="button" {...props} className={'rider-button ' + (secondary ? 'rider-button--secondary ' : '') + className}>
    {typeof children === 'string' ? t(children) : children}
  </button>;
}

export function Panel({ children, className = '' }) {
  return <div className={'rider-panel ' + className}>{children}</div>;
}

export function Row({ title, detail, icon, end, onClick, disabled, className = '' }) {
  const t = useText();
  const parts = <>{icon && <span className="rider-row-icon">{icon}</span>}<span className="rider-row-label">
    <strong>{t(title)}</strong>{detail && <small>{t(detail)}</small>}
  </span>{end ?? (onClick && <span aria-hidden="true" className="rider-chev">›</span>)}</>;
  const classes = 'rider-row ' + className;
  return onClick
    ? <button type="button" className={classes} onClick={onClick} disabled={disabled}>{parts}</button>
    : <div className={classes}>{parts}</div>;
}

export function Section({ title, children }) {
  const t = useText();
  return <section className="rider-section"><h2>{t(title)}</h2>{children}</section>;
}

export function Tabs({ items, value, onChange, label }) {
  const t = useText();
  return <div className="rider-tabs" role="group" aria-label={label}>
    {items.map((item) => <button type="button" key={item} aria-pressed={value === item} onClick={() => onChange(item)}>{t(item)}</button>)}
  </div>;
}

export function Toggle({ title, detail, checked, onChange }) {
  const t = useText();
  return <label className="rider-row rider-toggle">
    <span className="rider-row-label"><strong>{t(title)}</strong>{detail && <small>{t(detail)}</small>}</span>
    <input className="rider-switch" type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
  </label>;
}

export function Empty({ icon = <SavedIcon size={27} />, title, children }) {
  const t = useText();
  return <div className="rider-empty"><span className="rider-empty-icon">{icon}</span>
    <h2>{t(title)}</h2>{children}</div>;
}

export const modeIcon = (mode) => mode === 'bus' ? <BusIcon size={18} /> : <MetroIcon size={18} />;
export const modeName = (mode) => mode === 'bus' ? 'PMPML' : 'Pune Metro';
export const fareDisplay = (amount) => '₹' + amount.toLocaleString('en-IN');

export function downloadText(filename, content, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
