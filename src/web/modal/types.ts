import type { html } from 'hono/html';

export type Html = ReturnType<typeof html>;

export type ModalOptions = {
  id: string;
  title: string;
  action: string;
  open: boolean;
  body: Html;
  submit: Html;
};
