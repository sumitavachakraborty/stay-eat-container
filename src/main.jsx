import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/tokens.css';
import './styles/app.css';
// Last on purpose: media queries add no specificity, so the mobile layer
// only wins if it is loaded after the component layer it overrides.
import './styles/responsive.css';
import { ConfigProvider } from './lib/ConfigContext.jsx';
import { AuthProvider } from './lib/AuthContext.jsx';
import { RegionProvider } from './lib/RegionContext.jsx';
import App from './App.jsx';

// ConfigProvider is outermost: RegionProvider reads its currency list, and
// every page reads labels and options from it.
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ConfigProvider>
        <AuthProvider>
          <RegionProvider>
            <App />
          </RegionProvider>
        </AuthProvider>
      </ConfigProvider>
    </BrowserRouter>
  </React.StrictMode>
);
