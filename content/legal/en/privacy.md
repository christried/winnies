# Privacy Policy

This English text is a translation. Only the German text is binding.

This Privacy Policy applies to the web application **Winnies** at **winnies.christried.me**. It describes which personal data is processed in running this application.

## 1. Controller

Dominik Christian Gilges\
August-Thyssen-Str. 16\
52249 Eschweiler\
Email: winnies@christried.me

## 2. Overview

Winnies is a private hobby project for tracking “win challenges” in video games. There is no advertising, no tracking and no analytics tools. Only the data that is technically necessary for signing in, running and providing the application is processed.

## 3. Hosting (Vercel)

This application is hosted by Vercel Inc., 340 S Lemon Ave #4133, Walnut, CA 91789, USA. When the site is accessed, Vercel processes technically necessary access data in server logs, including the IP address, the date and time of the request, the requested URL, the referrer, and browser and operating system information. The legal basis is Art. 6(1)(f) GDPR (legitimate interest in secure and stable operation). Server location: Frankfurt. As Vercel is a US company, section 11 on transfers to third countries also applies.

## 4. Database (Neon)

Application data is stored in a PostgreSQL database at Neon Inc. (a US company). Database location: Frankfurt. It stores your account data (see section 5) and the content you create (see section 8). The legal basis is Art. 6(1)(b) and (f) GDPR.

## 5. Sign-in with Discord or Twitch

Signing in works exclusively through the OAuth service of a provider you choose: Discord (Discord Netherlands B.V. / Discord Inc., USA) or Twitch (Twitch Interactive, Inc., USA). With Discord the permissions “identify” and “email” are requested, with Twitch “openid” and “user:read:email”. From your profile at the provider you sign in with we store: your display name, your email address, the URL of your profile picture, your user ID at that provider and the OAuth tokens belonging to the sign-in. This data is required to provide your user account. Your account also remembers the version number of the newest Release you have seen, so that What’s new shows each Release only once. The legal basis is Art. 6(1)(b) GDPR (establishing and carrying out the user relationship).

If you sign in with both providers under the same email address, and each provider has verified that address, both sign-ins lead to the same user account. The display name and the profile picture then stay those of the provider you signed in with first; of the second provider we store your user ID there and its OAuth tokens.

## 6. Loading the profile picture

In the signed-in area, your profile picture is loaded directly from the servers of the provider it comes from: Discord’s (cdn.discordapp.com) or Twitch’s (static-cdn.jtvnw.net). In doing so, your IP address is transmitted to that provider. This is necessary to display your profile picture (Art. 6(1)(f) GDPR) and happens only in the signed-in area. No profile picture is loaded on the public shared view (section 9).

On your Profile you can upload a picture of your own as your Avatar instead, or show no picture, in which case the first letter of your display name is shown. Of an uploaded picture we store only a copy scaled down to 256 × 256 pixels, without the metadata of the file you chose (such as camera data or the place it was taken); the file itself is not kept. The copy is stored in the database (section 4) together with which of the three you chose, is loaded from our own servers and is shown only to you, in the signed-in area. It is deleted as soon as you choose “Remove picture” on your Profile, and otherwise together with your account. The legal basis is Art. 6(1)(b) GDPR.

## 7. Session, cookies and local storage

To keep you signed in, we set technically necessary session cookies (Better Auth): a cookie holding the session token (“\_\_Secure-better-auth.session_token”, lifetime 7 days, extended with use) and a cookie that caches the session and account data for 5 minutes at a time (“\_\_Secure-better-auth.session_data”). While you sign in with Discord or Twitch, a cookie that secures the sign-in process is also set for 5 minutes (“\_\_Secure-better-auth.state”). These cookies are strictly necessary for the function you expressly requested (signing in and staying signed in) and therefore do not require consent (§ 25(2) no. 2 TDDDG). In addition, we store your IP address and browser identifier (user agent) with each session for security purposes (Art. 6(1)(f) GDPR). This session data is deleted when the session expires or ends.

We also set five cookies that store your settings, each with a lifetime of one year: the chosen colour scheme (“winnies-color-theme”), the “Reduce motion” setting for less motion (“winnies-reduce-motion”), the chosen language (“winnies-language”), the chosen Look (“winnies-look”) and the last selected Winnie (“winnies:current-id”). The first four are set as soon as you change the respective setting or are signed in, the language only if you have chosen one; the fifth only in the signed-in area. They contain nothing but the respective setting. If you are signed in, your colour scheme, “Reduce motion” and your chosen language are also stored in your account, as is your Look.

If you switch to the Changelog, the Imprint or this Privacy Policy within the application, your browser stores the texts of these pages in its local storage (localStorage, entries with the prefix “content_”) so that they do not have to be loaded again. These entries contain no personal data and remain stored until a new version replaces them or you delete them in your browser.

When you start a sign-in, your browser notes the provider you chose in its session storage (sessionStorage, entry “winnies:sign-in-provider”), so that a sign-in that fails can name the provider and be started again. The entry contains only the provider’s name (“discord” or “twitch”) and is deleted when you close the tab.

## 8. Content you create

Within the application you create content: “Winnies” (named challenge lists) with individual challenges (game name and win condition), their timer times and counters. This content is stored linked to your account (Art. 6(1)(b) GDPR) and remains until you delete it or your account.

## 9. Share links

You can create a permanent, read-only share link for a Winnie. Anyone who knows this link can view the content of that Winnie (challenges, times, counters). Your identity, in particular your name and email address, is not disclosed through the share link. The legal basis is Art. 6(1)(f) GDPR; the publication happens at your request.

Signed-in people who know the link can also create their own copy of the Winnie in their account. What is copied is the challenges (game name, win condition, counter target, order and pinning) and, unless the person copying changes it, the Winnie’s name; times, counter values and information about you are not copied. The copy belongs to the account that created it and remains even if you delete your Winnie or your account.

## 10. Fonts, icons and tracking

Fonts (M PLUS Rounded 1c, Mochiy Pop One, Nunito and, for preview images, Noto Sans JP and Twemoji) are self-hosted; **no** connection to Google Fonts is made. Icons are built into the application and are not loaded from an external service. No analytics, tracking or advertising services are used. A cookie banner is therefore not required.

## 11. Transfers to third countries

Vercel, Discord, Twitch and Neon are, or belong to, companies based in the USA. Insofar as personal data is transferred to the USA in the process, this transfer is based on the European Commission’s standard contractual clauses (Art. 46(2)(c) GDPR), which form part of the respective data processing agreements; some providers are additionally certified under the EU-US Data Privacy Framework. A level of data protection fully comparable to the EU cannot be guaranteed in the USA.

## 12. Storage period

Account data and content are stored until you delete them or your account. You delete your account yourself on your Profile, with “Delete account”: together with it we delete your account data (section 5), your sign-ins with Discord and Twitch, your sessions, your uploaded picture (section 6), your Winnies with their challenges (section 8) and the record of what you created that the daily limits count. From then on the share links of your Winnies show that the Winnie no longer exists; copies others made of them remain theirs (section 9). An account with the Admin role cannot be deleted this way. Session data is deleted when the session expires. The host’s server logs are kept only for as long as needed for error analysis and security.

## 13. Your rights

You have the right of access (Art. 15), rectification (Art. 16), erasure (Art. 17), restriction of processing (Art. 18), data portability (Art. 20) and objection (Art. 21 GDPR). You can withdraw any consent you have given at any time with effect for the future. A message to the address given in section 1 is enough to exercise these rights.

## 14. Right to lodge a complaint

You have the right to lodge a complaint with a data protection supervisory authority. The competent authority is:

Landesbeauftragte für Datenschutz und Informationsfreiheit Nordrhein-Westfalen\
Kavalleriestraße 2–4\
40213 Düsseldorf

## 15. Date

Date of this Privacy Policy: December 2026.
