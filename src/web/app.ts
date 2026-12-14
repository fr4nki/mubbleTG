import { Hono } from 'hono';
import { html } from 'hono/html';
import { layout } from './layout.ts';
import { staticRoutes } from './static/index.ts';

export const createApp = () =>
  new Hono()
    .route('/', staticRoutes)
    .get('/', (c) => c.html(layout('Главная', html`<h1>mubbleTG</h1><p>Каркас работает.</p>`)));
