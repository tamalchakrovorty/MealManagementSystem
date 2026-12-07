import net from "node:net";
import tls from "node:tls";
import { randomUUID } from "node:crypto";

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  timeoutMs: number;
}

export interface MailMessage {
  to: string;
  subject: string;
  html: string;
  text?: string;
  from?: string;
}

interface SmtpResponse {
  code: number;
  lines: string[];
}

export class SmtpError extends Error {
  code?: number;

  constructor(message: string, code?: number) {
    super(message);
    this.name = "SmtpError";
    this.code = code;
  }
}

export function loadSmtpConfig(): SmtpConfig | null {
  const user = process.env.SMTP_USER;
  const rawPass = process.env.SMTP_PASS;
  if (!user || !rawPass) return null;

  const port = Number(process.env.SMTP_PORT || 587);
  return {
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port,
    secure: port === 465 && process.env.SMTP_SECURE !== "0",
    user,
    pass: rawPass.replace(/\s+/g, ""),
    from: (process.env.SMTP_FROM || "").trim() || user,
    timeoutMs: Number(process.env.SMTP_TIMEOUT_MS || 15000),
  };
}

function describeFailure(response: SmtpResponse): string {
  const detail = response.lines.join(" ");
  switch (response.code) {
    case 535:
      return "SMTP authentication failed. Check the Gmail address and app password (2-Step Verification must be on).";
    case 534:
      return "Gmail rejected the login. Generate a new App Password and update SMTP_PASS.";
    case 550:
      return "The recipient address was rejected by Gmail.";
    case 552:
      return "The message exceeded Gmail size limits.";
    default:
      return detail || `SMTP server returned code ${response.code}`;
  }
}

class SmtpClient {
  private socket: net.Socket | tls.TLSSocket | null = null;
  private buffer = "";
  private pendingLines: string[] = [];
  private resolveResponse: ((response: SmtpResponse) => void) | null = null;
  private rejectResponse: ((error: Error) => void) | null = null;

  constructor(private config: SmtpConfig) {}

  private attach(socket: net.Socket | tls.TLSSocket) {
    this.socket = socket;
    socket.setEncoding("utf8");
    socket.setTimeout(this.config.timeoutMs);
    socket.on("data", (chunk: string) => {
      this.buffer += chunk;
      this.pump();
    });
    socket.on("timeout", () => {
      this.fail(new SmtpError("SMTP server timed out"));
      socket.destroy();
    });
    socket.on("error", (error) => this.fail(error));
  }

  private pump() {
    let index = this.buffer.indexOf("\n");
    while (index >= 0) {
      const line = this.buffer.slice(0, index).replace(/\r$/, "");
      this.buffer = this.buffer.slice(index + 1);
      this.pendingLines.push(line);

      if (/^\d{3}( |$)/.test(line)) {
        const response: SmtpResponse = {
          code: Number(line.slice(0, 3)),
          lines: this.pendingLines,
        };
        this.pendingLines = [];
        const resolve = this.resolveResponse;
        this.resolveResponse = null;
        this.rejectResponse = null;
        resolve?.(response);
        return;
      }
      index = this.buffer.indexOf("\n");
    }
  }

  private fail(error: Error) {
    const reject = this.rejectResponse;
    this.resolveResponse = null;
    this.rejectResponse = null;
    reject?.(error);
  }

  private read(): Promise<SmtpResponse> {
    return new Promise((resolve, reject) => {
      this.resolveResponse = resolve;
      this.rejectResponse = reject;
      this.pump();
    });
  }

  private write(data: string) {
    if (!this.socket || this.socket.destroyed) {
      throw new SmtpError("SMTP connection is closed");
    }
    this.socket.write(data);
  }

  async open(): Promise<void> {
    const { host, port, secure, timeoutMs } = this.config;
    const socket: net.Socket = await new Promise((resolve, reject) => {
      const connection = net.connect({ host, port });
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        connection.destroy();
        reject(new SmtpError(`Connection to ${host}:${port} timed out after ${timeoutMs}ms`));
      }, timeoutMs);
      timer.unref?.();
      connection.once("connect", () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(connection);
      });
      connection.on("error", (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        connection.destroy();
        reject(
          new SmtpError(`Could not connect to SMTP server ${host}:${port} — ${error.message}`)
        );
      });
    });

    if (secure) {
      const secureSocket = await this.startTls(socket);
      this.attach(secureSocket);
      return;
    }

    this.attach(socket);
    await this.expect([220]);
  }

  private startTls(socket: net.Socket): Promise<tls.TLSSocket> {
    return new Promise((resolve, reject) => {
      const secureSocket = tls.connect({ socket, servername: this.config.host }, () => {
        secureSocket.removeListener("error", onError);
        resolve(secureSocket);
      });
      const onError = (error: Error) => {
        secureSocket.destroy();
        reject(new SmtpError(`TLS handshake failed — ${error.message}`));
      };
      secureSocket.once("error", onError);
    });
  }

  async upgrade(): Promise<void> {
    const plain = this.socket;
    if (!plain) throw new SmtpError("SMTP connection is closed");
    plain.removeAllListeners("data");
    plain.removeAllListeners("timeout");
    plain.removeAllListeners("error");
    const secureSocket = await this.startTls(plain as net.Socket);
    this.buffer = "";
    this.pendingLines = [];
    this.attach(secureSocket);
  }

  private async expect(codes: number[], command?: string): Promise<SmtpResponse> {
    if (command !== undefined) this.write(`${command}\r\n`);
    const response = await this.read();
    if (!codes.includes(response.code)) {
      throw new SmtpError(describeFailure(response), response.code);
    }
    return response;
  }

  async command(command: string, codes: number[]): Promise<SmtpResponse> {
    return this.expect(codes, command);
  }

  async sendData(payload: string, codes: number[]): Promise<SmtpResponse> {
    return this.expect(codes, payload);
  }

  close() {
    this.socket?.destroy();
    this.socket = null;
  }
}

function encodeHeader(value: string): string {
  if (/^[\x20-\x7e]*$/.test(value)) return value;
  return `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

function foldBase64(body: string): string {
  const encoded = Buffer.from(body, "utf8").toString("base64");
  const lines: string[] = [];
  for (let i = 0; i < encoded.length; i += 76) {
    lines.push(encoded.slice(i, i + 76));
  }
  return lines.join("\r\n");
}

function buildRawMessage(config: SmtpConfig, message: MailMessage): string {
  const from = message.from || config.from;
  const headers = [
    `From: ${from}`,
    `To: ${message.to}`,
    `Subject: ${encodeHeader(message.subject)}`,
    `Date: ${new Date().toUTCString().replace("GMT", "+0000")}`,
    `Message-ID: <${randomUUID()}@mms>`,
    "MIME-Version: 1.0",
    "Content-Type: text/html; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    foldBase64(message.html),
    "",
  ];
  return headers.join("\r\n");
}

function base64(value: string): string {
  return Buffer.from(value, "utf8").toString("base64");
}

export async function sendMail(config: SmtpConfig, message: MailMessage): Promise<void> {
  const client = new SmtpClient(config);
  try {
    await client.open();
    await client.command("EHLO mms.local", [250]);

    if (!config.secure) {
      await client.command("STARTTLS", [220]);
      await client.upgrade();
      await client.command("EHLO mms.local", [250]);
    }

    await client.command(`AUTH PLAIN ${base64(`\0${config.user}\0${config.pass}`)}`, [235]);
    await client.command(`MAIL FROM:<${config.user}>`, [250]);
    await client.command(`RCPT TO:<${message.to}>`, [250, 251]);
    await client.command("DATA", [354]);
    await client.sendData(`${buildRawMessage(config, message)}\r\n.`, [250]);
    await client.command("QUIT", [221]).catch(() => undefined);
  } finally {
    client.close();
  }
}

export async function deliverMail(message: MailMessage): Promise<void> {
  const config = loadSmtpConfig();
  if (!config) {
    throw new SmtpError("SMTP is not configured. Set SMTP_USER and SMTP_PASS in .env.local");
  }
  await sendMail(config, message);
}
