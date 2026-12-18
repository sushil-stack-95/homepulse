import { Injectable, Logger } from '@nestjs/common';
import { env } from '../../config/env';

export type SmsRegion = 'IN' | 'US' | 'EU' | 'UK';

export interface SmsSendInput {
  toE164: string;
  region: SmsRegion;
  senderName: string;
  mapsUrl: string;
  templateKey: 'sos_alert' | 'sos_resolved';
}

export interface SmsSendResult {
  provider: 'msg91' | 'twilio';
  providerMsgId: string;
  units: number;
  costMinorUnits: number;
  currency: 'INR' | 'USD' | 'EUR';
  deliveryStatus: 'queued' | 'sent' | 'mock_sent';
}

export interface SmsGateway {
  sendSosSms(input: SmsSendInput): Promise<SmsSendResult>;
}

@Injectable()
export class SmsRouterService implements SmsGateway {
  private readonly logger = new Logger(SmsRouterService.name);

  async sendSosSms(input: SmsSendInput): Promise<SmsSendResult> {
    if (input.region === 'IN') {
      return this.sendViaMsg91(input);
    }
    return this.sendViaTwilio(input);
  }

  private async sendViaMsg91(input: SmsSendInput): Promise<SmsSendResult> {
    if (!env.msg91AuthKey || !env.msg91SosTemplateId) {
      this.logger.warn(
        `[DRY-RUN MSG91] SOS SMS to ${input.toE164.slice(0, 5)}**** (${input.templateKey}) ${input.mapsUrl}`,
      );
      return {
        provider: 'msg91',
        providerMsgId: `mock_msg91_${Date.now()}`,
        units: 1,
        costMinorUnits: 25, // ~₹0.25 per SMS estimate in paise
        currency: 'INR',
        deliveryStatus: 'mock_sent',
      };
    }

    const res = await fetch('https://control.msg91.com/api/v5/flow/', {
      method: 'POST',
      headers: {
        authkey: env.msg91AuthKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        template_id: env.msg91SosTemplateId,
        sender: env.msg91SenderId,
        recipients: [
          {
            mobiles: input.toE164.replace(/^\+/, ''),
            name: input.senderName,
            url: input.mapsUrl,
          },
        ],
      }),
    });
    const data = (await res.json()) as { request_id?: string };
    return {
      provider: 'msg91',
      providerMsgId: data.request_id ?? `msg91_${Date.now()}`,
      units: 1,
      costMinorUnits: 25,
      currency: 'INR',
      deliveryStatus: res.ok ? 'queued' : 'sent',
    };
  }

  private async sendViaTwilio(input: SmsSendInput): Promise<SmsSendResult> {
    const isEu = input.region === 'EU' || input.region === 'UK';
    const estCost = isEu ? 6 : 2; // ~€0.06 EU / ~$0.02 US in minor units
    const currency: 'USD' | 'EUR' = isEu ? 'EUR' : 'USD';

    if (!env.twilioAccountSid || !env.twilioAuthToken || !env.twilioFromNumber) {
      this.logger.warn(
        `[DRY-RUN TWILIO] SOS SMS to ${input.toE164.slice(0, 5)}**** (${input.region}) ${input.mapsUrl}`,
      );
      return {
        provider: 'twilio',
        providerMsgId: `mock_twilio_${Date.now()}`,
        units: 1,
        costMinorUnits: estCost,
        currency,
        deliveryStatus: 'mock_sent',
      };
    }

    const auth = Buffer.from(`${env.twilioAccountSid}:${env.twilioAuthToken}`).toString('base64');
    const body = new URLSearchParams({
      To: input.toE164,
      From: env.twilioFromNumber,
      Body:
        input.templateKey === 'sos_alert'
          ? `HomePulse SOS: ${input.senderName} needs help! Last location: ${input.mapsUrl}`
          : `HomePulse Update: ${input.senderName} marked themselves safe.`,
    });

    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${env.twilioAccountSid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      },
    );
    const data = (await res.json()) as { sid?: string };
    return {
      provider: 'twilio',
      providerMsgId: data.sid ?? `twilio_${Date.now()}`,
      units: 1,
      costMinorUnits: estCost,
      currency,
      deliveryStatus: res.ok ? 'queued' : 'sent',
    };
  }
}
