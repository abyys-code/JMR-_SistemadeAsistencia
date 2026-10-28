import { installDateFields } from './utils/dateFields.js';
import './styles/main.css';
import { HashRouter } from './router/index.js';
const router = new HashRouter('app');
installDateFields(document.body);
router.init();
