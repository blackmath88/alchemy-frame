# Festival network study

Open `?mode=festival&publication=network` in either edition. Select **Venue only**, **With internet** or **Private administration**, then expand a path to see its purpose. This is a proposed topology. The shipped companion listens on loopback. Independent Chromium profiles on one computer stand in for venue clients.

| Origin | Destination | Why the path exists | Authority |
| --- | --- | --- | --- |
| Guest Wi-Fi | Claim and contribution gateway | Retrieve one private original or submit a guest photograph for review | Separate event-scoped grants for each operation in a venue deployment |
| Booth network | Shared FRAME companion | Save an original and its capture metadata | Station and event grant |
| Operations network | FRAME moderation | Approve or withdraw a photograph | Operator grant |
| Website, mobile app and AV playback | Approved media gateway | Pull the same approved photograph and remove it from subsequent views after withdrawal | Dedicated read-only feed identity |
| FRAME job queue | Print or merchandise desk | Send an explicitly requested, permitted job | Queue binding. Printer management has its own administrator |
| AV operator | Playback and switching controls | Issue a production command | AV-specific operator identity |
| Playback computer | Stage processor and displays | Render and transport pixels | A separate media path. HDMI, SDI and NDI are candidate transports |
| Private remote administrator | Named management service | Diagnose a system during an event | Identity-aware gateway or private VPN, restricted to management destinations |

In the proposal the firewall permits the paths above and their established replies. Guest clients cannot reach printer administration, switcher control or the network management interface. The playback computer pulls approved media through a gateway between the booth and AV networks. A router changing an input and a processor delivering pixels perform separate jobs.

The local mode can continue capturing, reviewing, printing locally and displaying previously or newly approved work during an internet outage if the venue LAN and companion stay available. With a broken local companion link, the implemented festival readers clear the feed after a failed refresh and retry. An existing download can outlive withdrawal.

An internet publisher would need explicit policy for approval, withdrawal, caching and retry. External social posting through official APIs remains proposed. Remote maintenance requires an independent private access path. Losing internet removes remote access and external publication while local operators retain the venue workflow.

The venue network, VPN, firewall policy, printer production, physical screen and NDI distribution have specification-level evidence only. The browser screenshots record the read-only exploration.
