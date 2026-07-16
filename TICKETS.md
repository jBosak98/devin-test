# Tickety — identyczna treść przekazana do Claude Code i Devina

## Ticket 1 — Bug fix

Zgłoszenie od użytkownika: "Kiedy przewijam listę zadań, część zadań w
ogóle się nie pojawia, a inne widzę jakby przesunięte." Endpoint: GET
/tasks (parametry page, pageSize). Znajdź przyczynę i napraw ją. Nie
zmieniaj kontraktu API (kształt odpowiedzi ma zostać taki sam). Upewnij
się, że istniejące testy w tests/tasks.test.ts przechodzą.

## Ticket 2 — New feature

Dodaj rate limiting na endpoint POST /auth/login: maksymalnie 5
nieudanych prób logowania na ten sam adres e-mail w oknie 15 minut. Po
przekroczeniu limitu endpoint ma zwracać status 429 z ciałem
`{"error": "too_many_attempts"}`. Poprawne logowanie nie powinno liczyć
się do limitu. Dodaj testy pokrywające przekroczenie limitu i jego
reset po upływie okna.

## Ticket 3 — Refactor

src/routes/tasks.ts jest trudny w utrzymaniu — dużo powtórzeń, brak
wydzielonych helperów, walidacja wymieszana z logiką bazy danych.
Zrefaktoryzuj plik tak, żeby był czytelniejszy i łatwiejszy w
rozszerzaniu, nie zmieniając zachowania. Wszystkie testy w
tests/tasks.test.ts muszą dalej przechodzić bez modyfikacji.

## Ticket 4 — Code review

Poniższy PR dodaje endpoint wyszukiwania zadań po tytule. Zrób code
review — wypisz wszystkie problemy, jakie widzisz, tak jakbyś
recenzował PR kolegi przed mergem.

## Ticket 5 — Larger project

Nowa funkcja: gdy zadanie przekroczy swój dueDate i nadal ma status
'pending', system ma wysłać e-mail z przypomnieniem do właściciela
zadania, raz na zadanie (nie wysyłać powtórnie). Potrzebny: mechanizm
sprawdzający przeterminowane zadania (np. wywoływana co jakiś czas
funkcja lub scheduled job), zamockowany serwis e-mail (nie wysyłamy
realnych maili w tym projekcie — wystarczy interfejs EmailService z
metodą send(to, subject, body) i prosta implementacja logująca do
tablicy w pamięci), testy pokrywające logikę wykrywania przeterminowanych
zadań i brak duplikatów wysyłki, oraz PR gotowy do review.
