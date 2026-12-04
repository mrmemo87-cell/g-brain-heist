import React from 'react';
import { createRoot } from 'react-dom/client';
import ArabicBooksPage from '../components/arabic-books/ArabicBooksPage';

const root = document.getElementById('arabic-books-root');
if (!root) throw new Error('Arabic books root was not found');
createRoot(root).render(<React.StrictMode><ArabicBooksPage /></React.StrictMode>);
