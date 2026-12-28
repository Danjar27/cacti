import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './theme.css';
import './themes';
import { installDevShim } from './devShim';

if (import.meta.env.DEV) {
	installDevShim();
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
	<React.StrictMode>
		<App />
	</React.StrictMode>,
);
