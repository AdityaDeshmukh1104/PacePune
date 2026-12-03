import { CheckCircleIcon, DownloadIcon, SmartphoneIcon } from './Icons';

export function InstallBanner({ canInstall, isInstalled, onInstall }) {
  if (isInstalled) {
    return (
      <div className="banner banner--installed" role="status">
        <div className="banner__icon">
          <CheckCircleIcon size={18} />
        </div>
        <div className="banner__body">
          <p className="banner__title">PacePune is installed</p>
          <p className="banner__sub">Running in standalone app mode.</p>
        </div>
      </div>
    );
  }

  if (canInstall) {
    return (
      <div className="banner">
        <div className="banner__icon">
          <SmartphoneIcon size={18} />
        </div>
        <div className="banner__body">
          <p className="banner__title">Install PacePune on Android</p>
          <p className="banner__sub">Launch full-screen from your home screen with offline shell support.</p>
        </div>
        <button type="button" className="btn btn--primary" onClick={onInstall}>
          <DownloadIcon size={16} />
          <span>Install</span>
        </button>
      </div>
    );
  }

  return (
    <div className="banner banner--subtle">
      <div className="banner__icon">
        <SmartphoneIcon size={18} />
      </div>
      <div className="banner__body">
        <p className="banner__title">Install on Android Chrome</p>
        <p className="banner__sub">
          Open over HTTPS (or localhost via USB debugging), then tap the browser menu and select{' '}
          <strong>Install app</strong> or <strong>Add to Home screen</strong>.
        </p>
      </div>
    </div>
  );
}
