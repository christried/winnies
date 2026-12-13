# Datenschutz&shy;erklärung

Diese Datenschutzerklärung gilt für die Web-Anwendung **Winnies** unter **winnies.christried.me**. Sie beschreibt, welche personenbezogenen Daten beim Betrieb dieser Anwendung verarbeitet werden.

## 1. Verantwortlicher

Dominik Christian Gilges\
August-Thyssen-Str. 16\
52249 Eschweiler\
E-Mail: winnies@christried.me

## 2. Überblick

Winnies ist ein privates Hobby-Projekt zum Verfolgen von „Win-Challenges“ in Videospielen. Es gibt keine Werbung, kein Tracking und keine Analyse-Tools. Verarbeitet werden ausschließlich die Daten, die für Anmeldung, Betrieb und Bereitstellung der Anwendung technisch erforderlich sind.

## 3. Hosting (Vercel)

Diese Anwendung wird bei der Vercel Inc., 340 S Lemon Ave #4133, Walnut, CA 91789, USA, gehostet. Beim Aufruf der Seite verarbeitet Vercel technisch notwendige Zugriffsdaten in Server-Logs, darunter IP-Adresse, Datum und Uhrzeit der Anfrage, die angefragte URL, den Referrer sowie Browser- und Betriebssystem-Angaben. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an einem sicheren und stabilen Betrieb). Serverstandort: Frankfurt. Da Vercel ein US-Unternehmen ist, gilt zusätzlich Abschnitt 11 zur Drittlandübermittlung.

## 4. Datenbank (Neon)

Anwendungsdaten werden in einer PostgreSQL-Datenbank bei der Neon Inc. (US-Unternehmen) gespeichert. Datenbankstandort: Frankfurt. Gespeichert werden Ihre Kontodaten (siehe Abschnitt 5) sowie die von Ihnen erstellten Inhalte (siehe Abschnitt 8). Rechtsgrundlage ist Art. 6 Abs. 1 lit. b und lit. f DSGVO.

## 5. Anmeldung über Discord oder Twitch

Die Anmeldung erfolgt ausschließlich über den OAuth-Dienst eines Anbieters, den Sie wählen: Discord (Discord Netherlands B.V. / Discord Inc., USA) oder Twitch (Twitch Interactive, Inc., USA). Bei Discord werden die Berechtigungen „identify“ und „email“ angefragt, bei Twitch „openid“ und „user:read:email“. Aus Ihrem Profil bei dem Anbieter, über den Sie sich anmelden, speichern wir: Anzeigename, E-Mail-Adresse, die URL Ihres Profilbilds, Ihre Benutzerkennung bei diesem Anbieter sowie die zur Anmeldung gehörenden OAuth-Token. Diese Daten sind erforderlich, um Ihr Nutzerkonto bereitzustellen. Außerdem merkt sich Ihr Konto die Versionsnummer des neuesten Releases, das Sie gesehen haben, damit „Was ist neu“ jedes Release nur einmal zeigt. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Begründung und Durchführung des Nutzungsverhältnisses).

Melden Sie sich über beide Anbieter mit derselben E-Mail-Adresse an und hat jeder Anbieter diese Adresse bestätigt, führen beide Anmeldungen zu demselben Nutzerkonto. Anzeigename und Profilbild bleiben dann die des Anbieters, über den Sie sich zuerst angemeldet haben; vom zweiten Anbieter speichern wir Ihre dortige Benutzerkennung und dessen OAuth-Token.

## 6. Einbindung des Profilbilds

Im angemeldeten Bereich wird Ihr Profilbild direkt von den Servern des Anbieters geladen, von dem es stammt: von Discord (cdn.discordapp.com) oder von Twitch (static-cdn.jtvnw.net). Dabei wird Ihre IP-Adresse an diesen Anbieter übertragen. Dies ist zur Anzeige Ihres Profilbilds erforderlich (Art. 6 Abs. 1 lit. f DSGVO) und geschieht nur im angemeldeten Bereich. Auf der öffentlichen Teilen-Ansicht (Abschnitt 9) wird kein Profilbild geladen.

In Ihrem Profil können Sie stattdessen ein eigenes Bild als Avatar hochladen oder kein Bild anzeigen lassen; dann wird der erste Buchstabe Ihres Anzeigenamens gezeigt. Von einem hochgeladenen Bild speichern wir nur eine auf 256 × 256 Pixel verkleinerte Kopie ohne die Metadaten der von Ihnen gewählten Datei (etwa Kameradaten oder den Aufnahmeort); die Datei selbst wird nicht aufbewahrt. Die Kopie wird zusammen mit Ihrer Auswahl unter den drei Möglichkeiten in der Datenbank gespeichert (Abschnitt 4), von unseren eigenen Servern geladen und nur Ihnen im angemeldeten Bereich angezeigt. Sie wird gelöscht, sobald Sie in Ihrem Profil „Bild entfernen“ wählen, und andernfalls zusammen mit Ihrem Konto. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO.

## 7. Sitzung, Cookies und lokaler Speicher

Zur Aufrechterhaltung Ihrer Anmeldung setzen wir technisch notwendige Sitzungs-Cookies (Better Auth): ein Cookie mit dem Sitzungs-Token („\_\_Secure-better-auth.session_token“, Laufzeit 7 Tage, wird bei Nutzung verlängert) und ein Cookie, das die Sitzungs- und Kontodaten für jeweils 5 Minuten zwischenspeichert („\_\_Secure-better-auth.session_data“). Während der Anmeldung über Discord oder Twitch wird außerdem für 5 Minuten ein Cookie gesetzt, das den Anmeldevorgang absichert („\_\_Secure-better-auth.state“). Diese Cookies sind für die von Ihnen ausdrücklich angeforderte Funktion (anmelden und angemeldet bleiben) unbedingt erforderlich und bedürfen daher keiner Einwilligung (§ 25 Abs. 2 Nr. 2 TDDDG). Zusätzlich speichern wir zu jeder Sitzung Ihre IP-Adresse und die Browserkennung (User-Agent) zu Sicherheitszwecken (Art. 6 Abs. 1 lit. f DSGVO). Diese Sitzungsdaten werden mit Ablauf bzw. Beendigung der Sitzung gelöscht.

Daneben setzen wir fünf Cookies, die Ihre Einstellungen speichern, jeweils mit einer Laufzeit von einem Jahr: das gewählte Farbschema („winnies-color-theme“), die Einstellung „Weniger Bewegung“ („winnies-reduce-motion“), die gewählte Sprache („winnies-language“), den gewählten Look („winnies-look“) und die zuletzt ausgewählte Winnie („winnies:current-id“). Die ersten vier werden gesetzt, sobald Sie die jeweilige Einstellung ändern oder angemeldet sind, die Sprache dabei nur, wenn Sie eine gewählt haben; das fünfte nur im angemeldeten Bereich. Sie enthalten ausschließlich die jeweilige Einstellung. Sind Sie angemeldet, werden Farbschema, „Weniger Bewegung“ und die gewählte Sprache zusätzlich in Ihrem Konto gespeichert, ebenso Ihr Look.

Wechseln Sie innerhalb der Anwendung zum Changelog, zum Impressum oder zu dieser Datenschutzerklärung, legt Ihr Browser die Texte dieser Seiten in seinem lokalen Speicher ab (localStorage, Einträge mit dem Präfix „content_“), damit sie nicht erneut geladen werden müssen. Diese Einträge enthalten keine personenbezogenen Daten und bleiben gespeichert, bis eine neue Fassung sie ersetzt oder Sie sie in Ihrem Browser löschen.

Starten Sie eine Anmeldung, merkt sich Ihr Browser den gewählten Anbieter in seinem Sitzungsspeicher (sessionStorage, Eintrag „winnies:sign-in-provider“), damit eine fehlgeschlagene Anmeldung den Anbieter nennen und erneut gestartet werden kann. Der Eintrag enthält ausschließlich den Namen des Anbieters („discord“ oder „twitch“) und wird gelöscht, wenn Sie den Tab schließen.

## 8. Von Ihnen erstellte Inhalte

Innerhalb der Anwendung erstellen Sie Inhalte – „Winnies“ (benannte Challenge-Listen) mit einzelnen Challenges (Spielname und Siegbedingung), zugehörigen Timer-Zeiten und Zählern. Diese Inhalte werden Ihrem Konto zugeordnet gespeichert (Art. 6 Abs. 1 lit. b DSGVO) und verbleiben, bis Sie sie oder Ihr Konto löschen.

## 9. Teilen-Links

Sie können für eine Winnie einen dauerhaften, schreibgeschützten Teilen-Link erzeugen. Jede Person, die diesen Link kennt, kann die Inhalte der betreffenden Winnie (Challenges, Zeiten, Zähler) einsehen. Ihre Identität – insbesondere Name und E-Mail-Adresse – wird über den Teilen-Link nicht offengelegt. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO; die Veröffentlichung erfolgt auf Ihre Veranlassung.

Angemeldete Personen, die den Link kennen, können außerdem eine eigene Kopie der Winnie in ihrem Konto anlegen. Kopiert werden die Challenges (Spielname, Siegbedingung, Zählerziel, Reihenfolge und Anheftung) und, sofern die kopierende Person ihn nicht ändert, der Name der Winnie; Zeiten, Zählerstände und Angaben zu Ihrer Person werden nicht kopiert. Die Kopie gehört dem Konto, das sie angelegt hat, und bleibt bestehen, auch wenn Sie Ihre Winnie oder Ihr Konto löschen.

## 10. Schriftarten, Symbole und Tracking

Schriftarten (M PLUS Rounded 1c, Mochiy Pop One, Nunito sowie für Vorschaubilder Noto Sans JP und Twemoji) werden selbst gehostet ausgeliefert; es wird **keine** Verbindung zu Google Fonts hergestellt. Symbole sind fest in die Anwendung eingebunden und werden nicht von einem externen Dienst nachgeladen. Es kommen keine Analyse-, Tracking- oder Werbedienste zum Einsatz. Ein Cookie-Banner ist daher nicht erforderlich.

## 11. Übermittlung in Drittländer

Vercel, Discord, Twitch und Neon sind bzw. gehören zu Unternehmen mit Sitz in den USA. Soweit dabei personenbezogene Daten in die USA übermittelt werden, stützt sich diese Übermittlung auf die Standardvertragsklauseln der EU-Kommission (Art. 46 Abs. 2 lit. c DSGVO), die Bestandteil der jeweiligen Auftragsverarbeitungsverträge sind; einzelne Anbieter sind zusätzlich nach dem EU-US Data Privacy Framework zertifiziert. In den USA kann kein mit der EU vollständig vergleichbares Datenschutzniveau garantiert werden.

## 12. Speicherdauer

Kontodaten und Inhalte werden gespeichert, bis Sie sie bzw. Ihr Konto löschen. Ihr Konto löschen Sie selbst auf Ihrem Profil, mit „Konto löschen“: Mit ihm löschen wir Ihre Kontodaten (Abschnitt 5), Ihre Anmeldungen mit Discord und Twitch, Ihre Sitzungen, Ihr hochgeladenes Bild (Abschnitt 6), Ihre Winnies mit ihren Challenges (Abschnitt 8) und den Nachweis dessen, was Sie erstellt haben, den die täglichen Limits zählen. Die Teilen-Links Ihrer Winnies zeigen ab dann, dass es die Winnie nicht mehr gibt; Kopien, die andere davon gemacht haben, bleiben deren (Abschnitt 9). Ein Konto mit der Rolle Admin lässt sich so nicht löschen. Sitzungsdaten werden mit Ablauf der Sitzung gelöscht. Server-Logs des Hosters werden nur für die zur Fehleranalyse und Sicherheit erforderliche Dauer vorgehalten.

## 13. Ihre Rechte

Sie haben das Recht auf Auskunft (Art. 15), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch (Art. 21 DSGVO). Eine erteilte Einwilligung können Sie jederzeit mit Wirkung für die Zukunft widerrufen. Zur Ausübung genügt eine Nachricht an die unter Abschnitt 1 genannte Adresse.

## 14. Beschwerderecht

Sie haben das Recht, sich bei einer Datenschutz-Aufsichtsbehörde zu beschweren. Zuständig ist:

Landesbeauftragte für Datenschutz und Informationsfreiheit Nordrhein-Westfalen\
Kavalleriestraße 2–4\
40213 Düsseldorf

## 15. Stand

Stand dieser Datenschutzerklärung: Dezember 2026.
