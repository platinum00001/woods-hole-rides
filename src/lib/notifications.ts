import type { RideRecord } from "@/lib/storage/types";
import { siteConfig } from "@/config/site";

export type OwnerAlertKind = "confirmed" | "pending" | "canceled" | "rescheduled";

export interface NotificationHooks {
  customerConfirmed(ride: RideRecord): Promise<void>;
  customerPending(ride: RideRecord, suggestions: string[]): Promise<void>;
  customerCanceled(ride: RideRecord): Promise<void>;
  ownerAlert(ride: RideRecord, kind: OwnerAlertKind): Promise<void>;
}

function smtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM);
}

export function createLoggingNotifier(log: (message: string) => void = console.info): NotificationHooks {
  const skip = (kind: string, ride: RideRecord) => {
    log(
      `[woods-hole-rides] notification skipped (email is not configured): ${kind} for ${ride.id} <${ride.email}>`,
    );
  };
  return {
    async customerConfirmed(ride) {
      skip("customer confirmed", ride);
    },
    async customerPending(ride, suggestions) {
      skip(`customer pending (${suggestions.length} suggestions)`, ride);
    },
    async customerCanceled(ride) {
      skip("customer canceled", ride);
    },
    async ownerAlert(ride, kind) {
      skip(`owner ${kind}`, ride);
    },
  };
}

async function sendMail(to: string, subject: string, text: string): Promise<void> {
  const nodemailer = await import("nodemailer");
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === "true" || port === 465;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: user ? { user, pass: pass ?? "" } : undefined,
  });
  await transport.sendMail({
    from: process.env.SMTP_FROM,
    to,
    subject,
    text,
  });
}

function rideSummary(ride: RideRecord): string {
  return [
    `Confirmation: ${ride.id}`,
    `Passenger: ${ride.customerName}`,
    `Phone: ${ride.phone}`,
    `When: ${ride.pickupTime}`,
    `Pickup: ${ride.pickup}`,
    `Drop-off: ${ride.dropoff}`,
    `Passengers: ${ride.passengers}`,
    `Luggage: ${ride.luggage || "none given"}`,
    ride.specialRequests ? `Notes: ${ride.specialRequests}` : "",
    `Status: ${ride.status}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function createSmtpNotifier(log: (message: string) => void = console.info): NotificationHooks {
  const logging = createLoggingNotifier(log);
  const owner = process.env.OWNER_NOTIFY_EMAIL;

  async function safe(label: string, to: string | undefined, subject: string, text: string, fallback: () => Promise<void>) {
    if (!to) {
      await fallback();
      return;
    }
    try {
      await sendMail(to, subject, text);
    } catch (error) {
      log(`[woods-hole-rides] email failed (${label}). The ride was still saved.`);
      console.error(error);
    }
  }

  return {
    customerConfirmed(ride) {
      return safe(
        "customer confirmed",
        ride.email,
        `${siteConfig.businessName} confirmation ${ride.id}`,
        `You're booked with ${siteConfig.businessName}.\n\n${rideSummary(ride)}\n`,
        () => logging.customerConfirmed(ride),
      );
    },
    customerPending(ride, suggestions) {
      const extra =
        suggestions.length > 0
          ? `\nNearby times that look open:\n${suggestions.map((item) => `- ${item}`).join("\n")}\n`
          : "";
      return safe(
        "customer pending",
        ride.email,
        `${siteConfig.businessName} request ${ride.id}`,
        `We received your ride request and will contact you to confirm a time.\n\n${rideSummary(ride)}\n${extra}`,
        () => logging.customerPending(ride, suggestions),
      );
    },
    customerCanceled(ride) {
      return safe(
        "customer canceled",
        ride.email,
        `${siteConfig.businessName} cancellation ${ride.id}`,
        `This ride has been canceled.\n\n${rideSummary(ride)}\n`,
        () => logging.customerCanceled(ride),
      );
    },
    ownerAlert(ride, kind) {
      return safe(
        "owner alert",
        owner,
        `${siteConfig.businessName}: ${kind} ${ride.id}`,
        `${kind}\n\n${rideSummary(ride)}\n`,
        () => logging.ownerAlert(ride, kind),
      );
    },
  };
}

export function createNotifier(): NotificationHooks {
  if (!smtpConfigured()) return createLoggingNotifier();
  return createSmtpNotifier();
}
