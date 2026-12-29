import { createRoot } from 'react-dom/client';
import Public from './Public.jsx';
import Admin from './Admin.jsx';
import './index.css';
createRoot(document.getElementById('root')).render(location.pathname.startsWith('/admin') ? <Admin /> : <Public />);
