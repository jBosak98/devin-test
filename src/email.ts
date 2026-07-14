export interface Email {
  to: string;
  subject: string;
  body: string;
}

export interface EmailService {
  send(to: string, subject: string, body: string): void;
}

export class InMemoryEmailService implements EmailService {
  readonly sent: Email[] = [];

  send(to: string, subject: string, body: string): void {
    this.sent.push({ to, subject, body });
  }
}
