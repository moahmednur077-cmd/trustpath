# TrustPath: 3-minute demo script

## Before you go on stage

1. `.env.local` is filled in and `DEMO_MODE=true`.
2. The app is open on the landing page `/`, browser at 100% zoom.
3. Click **Demo**, then **Reset demo data**, then **Yes, reset**. Wait for the "back to its starting point" toast. This guarantees a clean start.
4. Have your phone ready to scan the QR code (optional, but it lands well).
5. No AI key is needed. The demo runs the same with or without `LLM_API_KEY`.

**The story in one line:** "Both sides prove who they are before they meet. A real student and a real consultant can shake hands. A fake consultant can't."

## Click path

| Time | Click path | Say |
|---|---|---|
| 0:00 | **Landing `/`.** Point at the tagline. | "Scholarship scams hurt students, and fake applicants waste consultants' time. TrustPath makes both sides verify before they meet." |
| 0:15 | Click the floating **Demo** button (bottom right). Show the four accounts. | "Four prepared accounts so you can see every case." |
| 0:25 | Click **Log in** next to **Genuine Student** (Daniel Mensah). | |
| 0:30 | **Dashboard.** Let the trust ring count up to 100. Point at the green **Verified** badge, then at "Why this score" (green ticks). | "Daniel is verified. Every point has a plain reason. No black box." |
| 0:45 | Scroll to **Your privacy**. Switch **Share GPA** off, then on. A toast confirms each change. Point at the locked **Share contact details**. | "He decides what consultants can see. His contact stays locked until a handshake." |
| 1:00 | In the **Consultants** list, find **Victor Lane** (Flagged, 15). Hover the disabled **Start Handshake** button. | "The fake consultant's license isn't in the registry. The button explains exactly why it's blocked." The tooltip reads: *Victor Lane isn't verified. We couldn't find this license number in the registry.* |
| 1:15 | Click **Message** on Victor Lane. | |
| 1:20 | **Chat.** Point at the red warning under Victor's message. Click **Why was this flagged?** | "He promised a guaranteed visa and pushed Daniel to pay now. Both sides see the warning. It's a warning, not a verdict." |
| 1:35 | Point at the **side panel**. | "Daniel sees only what Victor chose to share, plus his score and Flagged badge." |
| 1:45 | Click **Back to dashboard**, then **Message** on **Amara Okafor**. Show the friendly conversation. Optionally type "Great, let's talk Monday" and press Enter. | "Amara is licensed and verified. Normal conversation, no warnings." |
| 2:00 | Click **Back to dashboard**, then **Start Handshake** on Amara's card. | "Both verified, no unresolved warnings, so the handshake is allowed." |
| 2:05 | **Handshake page.** Confetti. Show both names with Verified badges and the QR code. | "A proof you can share." |
| 2:15 | Scan the QR with your phone, or click **Open public page**. | "Anyone can check this on their phone with no login. It shows names, badges and the date, nothing private." |
| 2:30 | Open the user menu (top right), then **Sign out**. Click **Demo**, then **Log in** as **Genuine Consultant** (Amara). | "Now Amara's side." |
| 2:40 | **Dashboard, Students list.** Point at **Tariq Hossain** (Flagged, 45). His GPA is shown and his target countries say "not shared". | "His transcript doesn't match his profile and looks edited. And Amara sees only what he allowed." |
| 2:50 | Click **Message** on **Daniel Mensah**. Point at his contact details in the side panel. | "Because they shook hands, Daniel's contact is now unlocked. For Tariq it stays locked." |
| 2:58 | Finish with the tagline. | "Verify before you trust. Both sides." |

**Cleanup for the next run:** Demo, then **Reset demo data**.

## If something goes wrong

| Problem | Fix |
|---|---|
| Demo panel says "Demo mode is switched off" | Set `DEMO_MODE=true` in `.env.local` and restart the dev server |
| "TrustPath isn't connected to its database yet" | Fill in the three Supabase variables in `.env.local` and restart |
| A demo account looks wrong | Demo, then **Reset demo data** |
| Start Handshake with Amara is disabled | A high-risk message was sent earlier. Open the chat as the person who received it and click **I've read this warning**, or reset |
| Poor Wi-Fi at the venue | The app loads no external fonts or scripts. Only Supabase needs the network, so use a phone hotspot |

## Optional extras if you have time

- **Live scam warning.** Log in as Genuine Consultant, open the chat with Daniel and send: `I can guarantee your visa, pay now!` Show the red banner. Log in as Daniel and show the same warning on his side with **I've read this warning**. The handshake stays blocked until he reads it.
- **Onboarding.** Sign up as a new student, upload any transcript image, and show the three-step wizard and the animated verification screen. With no AI key it ends with a "Checked with basic rules" note.
