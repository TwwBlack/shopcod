<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Profile photos use owner-checked upload paths and five-minute signed Storage links issued only to the owner or a verified platform administrator; the public media route rejects profile paths to prevent unauthenticated access.
- Subscription reads use the shared deadline evaluator before filtering or reporting metrics; database write policies enforce the same exclusive end timestamp so stale stored statuses cannot extend access. Courtesy grants remain independent of paid subscription status.
- Support attachments reuse image-signature validation, remain private, and are signed only after ticket-owner or platform-admin authorization; internal messages are filtered server-side so customers never receive staff notes.
- Client problem notifications resolve support categories in a shared client-safe mapping; payment confirmations retain their billing destination to keep support independent of payment verification.

- Catalog media uses authenticated product ownership checks and private signed links; deterministic selection refuses ambiguous product matches to prevent cross-tenant or incorrect product sends.
