import { Link } from 'react-router-dom';
import { useConfigValue } from '../lib/ConfigContext.jsx';

// Copy lives in app_configs under "announcement".
export default function AnnouncementBar() {
  const announcement = useConfigValue('announcement', {});
  if (!announcement.text) return null;

  return (
    <div className="announcement-bar">
      {announcement.text}{' '}
      {announcement.link_label && (
        <Link to={announcement.link_to || '/'} className="announcement-bar-link">
          {announcement.link_label}
        </Link>
      )}
    </div>
  );
}
