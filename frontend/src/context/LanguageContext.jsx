import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import en from '../locales/en.json';
import ne from '../locales/ne.json';

const STORAGE_KEY = 'urbanStayLang';
const DICTIONARIES = { en, ne };

const resolveKey = (obj, path) =>
  path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);

const interpolate = (template, vars) => {
  if (typeof template !== 'string' || !vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, key) =>
    vars[key] !== undefined ? String(vars[key]) : `{${key}}`
  );
};

const LanguageContext = createContext();

export const LanguageProvider = ({ children }) => {
  const [language, setLanguageState] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'ne' ? 'ne' : 'en';
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, language);
    document.documentElement.lang = language;
    document.documentElement.setAttribute('data-lang', language);
  }, [language]);

  const setLanguage = useCallback((nextLang) => {
    setLanguageState(nextLang === 'ne' ? 'ne' : 'en');
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => (prev === 'en' ? 'ne' : 'en'));
  }, []);

  const t = useCallback(
    (key, vars) => {
      const dict = DICTIONARIES[language] || en;
      const value = resolveKey(dict, key) ?? resolveKey(en, key) ?? key;
      return interpolate(value, vars);
    },
    [language]
  );

  const translateOption = useCallback(
    (group, value) => {
      if (!value) return value;
      const dict = DICTIONARIES[language] || en;
      return dict.options?.[group]?.[value] ?? en.options?.[group]?.[value] ?? value;
    },
    [language]
  );

  return (
    <LanguageContext.Provider
      value={{ language, setLanguage, toggleLanguage, t, translateOption }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
