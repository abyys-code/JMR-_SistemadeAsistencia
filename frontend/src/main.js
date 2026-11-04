import { installDateFields } from './utils/dateFields.js';
import './styles/main.css';
import { HashRouter } from './router/index.js';
import { installResponsiveTables } from './utils/responsiveTables.js';
const router = new HashRouter('app');
installDateFields(document.body);
installResponsiveTables(document.getElementById('app'));
router.init();
