import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import HomePageHeroCopy from '../src/components/HomePageHeroCopy.js';

const indexPath = resolve('dist/index.html');
const indexHtml = await readFile(indexPath, 'utf8');
const rootElement = '<div id="root"></div>';

if (!indexHtml.includes(rootElement)) {
  throw new Error(`Could not find the React root element in ${indexPath}`);
}

const prerenderedHero = renderToStaticMarkup(React.createElement(HomePageHeroCopy));
const updatedHtml = indexHtml.replace(rootElement, `<div id="root">${prerenderedHero}</div>`);

await writeFile(indexPath, updatedHtml);
