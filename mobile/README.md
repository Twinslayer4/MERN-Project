# Nextstep mobile

The iOS and Android app uses the same account and API as the Nextstep web app. Its primary tabs are **Overview**, **Applications**, **Resumes**, **Calendar**, and **Alerts**. Administrators also see the **Admin** tab. Open the account menu in the header to view your profile or log out.

## Run on a phone

Use Node.js 22.22 or later and an Expo Go version compatible with SDK 58. From the repository root, run:

```powershell
cd mobile
npm ci
Copy-Item .env.example .env.local
npm start
```

Without an override, the app connects to `https://lamp.cop4331clampproject.com`. To use a local backend, set `EXPO_PUBLIC_API_URL` in `.env.local` to the computer’s Wi-Fi address and API port, such as `http://192.168.1.42:5000`. Use the same backend and database for both clients. Restart Metro after editing `.env.local`.

Scan the Metro QR with the iPhone Camera app or **Scan QR code** in Expo Go on Android. Keep the computer and phone on the same Wi-Fi. Set `EXPO_PUBLIC_API_URL=` explicitly to enable **Preview sample workspace**, which uses disposable application and interview data.

If the phone can reach Metro but cannot reach port 5000, set `EXPO_PUBLIC_API_URL=http://192.168.1.42:8081` and `NEXTSTEP_DEV_API_PROXY=1` in `.env.local`, with the computer’s current address. Restart Metro. Verify `/api/ping` from the phone before signing in.

## Verify your email or reset your password

On the sign-in screen, tap **Need to verify your email?** and request a link for your account. Paste the link or its token in **Verification link or token**, then tap **Verify email** and sign in. The app completes verification using the API.

Tap **Forgot password?** and then **Email reset code**. Copy the one-time code from the email, paste it into **Reset code or link**, and enter your new password twice. The same field accepts a reset link from an earlier email.

With local Docker and no mail sender configured, the API prints recovery emails to its logs. From the repository root, run `docker compose logs --tail 100 api` and copy the newest code or link for your account. To deliver emails to an inbox, configure `BREVO_API_KEY` and `EMAIL_FROM` on the backend. Set `FRONTEND_URL` to the web client’s address for verification and web reset links.

## Shared workflows

| Workflow | API |
| --- | --- |
| Sign-in, registration, profile | `POST /api/auth/login`, `POST /api/users`, `GET /api/users/:userId` |
| Email verification and recovery | `POST /api/auth/resend-verification`, `POST /api/auth/verify-email`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password` |
| Applications and posting lookup | `GET` and `POST /api/users/:userId/applications`, `GET`, `PATCH`, and `DELETE /api/applications/:id`, `POST /api/lookup/job`, `GET /api/lookup/company` |
| Resumes | `GET` and `POST /api/users/:userId/resumes`, `GET /api/resumes/:id/file`, `DELETE /api/resumes/:id`. Select PDF files up to 5 MB. Downloads open the device’s share sheet. |
| Interviews | `GET` and `POST /api/users/:userId/interviews`, `PATCH` and `DELETE /api/interviews/:id`. Schedule from Calendar or from an application’s details. The date and time remain as entered on either platform. |
| Alerts and job matches | `/api/alerts`, `/api/alerts/jobs`, and `/api/job-matching`. See interviews in the next seven days, run an on-demand job search, open or remove matches, and share saved preferences and unread state with the web app. |
| Tailored resume feedback | `/api/recommendations`. Open an application, save its job description, and choose a saved PDF. View or regenerate the same saved feedback on either platform. Generation requires `GEMINI_API_KEY` on the server. |
| Admin | `/api/admin/users`. Admins can search accounts, view details, change roles, and delete another account. |

Mobile stores the token and user ID in Expo SecureStore. Logging out or receiving an expired-session response clears the local session. Use test credentials and sample PDFs when testing on a local HTTP network.
