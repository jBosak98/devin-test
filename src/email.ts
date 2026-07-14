export interface EmailService {
  send(to: string, subject: string, body: string): void;
}

export interface SentEmail {
  to: string;
  subject: string;
  body: string;
}

export class InMemoryEmailService implements EmailService {
  public readonly sent: SentEmail[] = [];

  send(to: string, subject: string, body: string): void {
    this.sent.push({ to, subject, body });
  }
}
