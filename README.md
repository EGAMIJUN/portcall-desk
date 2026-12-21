# PortCall Desk

Husbanding checklists for vessel calls, inside Jira. Built for Atlassian Codegeist 2026 (category: Apps for Specialized Industries).

A ship's agent gets an arrival notice: vessel, ETA, ETD, berth. Today the checklist lives in Excel and in someone's head. PortCall Desk turns that notice into one Jira Epic for the vessel and a standard set of 36 husbanding tasks (PDA and funds, port entry notification, ship security notification (ISPS), customs/NACCS and cargo manifest, ship's stores declaration, dangerous goods, advance waste notification, harbour master, port dues, quarantine, ballast water, sanitation certificate, immigration, berth, pilot, tugs, line handlers, launch boat, agent attendance and NOR, bunkers, provisions and fresh water, cash to master and mail, crew change, repairs and surveys, waste, outbound manifest, departure clearance, departure report, final accounts) with due dates computed from ETA and ETD. When the ETA or ETD moves, one sentence to the agent moves the open due dates that depend on it, and actual times (all fast, NOR, cargo start, departure and more) are recorded on the port call as they happen.

## What is in it
- **Rovo agent "Husbanding Coordinator"** with five actions: create port call (vessel particulars read from the arrival notice), update ETA and/or ETD, record a port call event (actual times), get status, list port calls. It replies in the language you write in (English or Japanese). Writes and reads Jira as the signed-in user.
- **Rovo MCP module** exposing the same five actions as tools.
- **Jira global page "PortCall Desk"** (UI Kit): all port calls with progress, overdue and due-in-24h counts, and a form to create one.
- The task template and its offsets live in `src/schedule.js`. They are defaults for a Japanese port call, not legal advice.

## Demo video
[Watch on YouTube](https://youtu.be/5ol3M4pkd6I) (2:26, chapters in the description), or [demo/portcall-desk-demo.mp4](demo/portcall-desk-demo.mp4) in this repo: an arrival notice turned into a port call with 36 tasks, an actual time recorded, the ETD moved in Japanese, the status and dashboard, and the same tools called through the Forge MCP server from an external MCP client.

## Testing instructions for judges
1. Install PortCall Desk with the installation link from the Devpost submission, on a Jira Cloud site where Rovo is enabled.
2. Use a Jira project that has Epic and Task issue types. A project with "port", "vessel" or "ship" in its name is picked automatically; otherwise give the project key.
3. Jira page: open **Apps > PortCall Desk**, enter a vessel name and ETA, and press **Create port call**. One Epic and the husbanding tasks with due dates are created.
4. Rovo: open **Ask Rovo**, choose **Husbanding Coordinator** and try:
   - `Arrival notice: MV EXAMPLE, IMO 9123453, call sign 3FXY9, flag Panama, GT 31,540, LOA 199.9 m. Principal: Northwind Shipping. Cargo: steel coils. ETA 2027-02-15 09:00, ETD 2027-02-17 16:00, Berth No. 5. Please open the port call.`
   - `MV EXAMPLE was all fast at 2027-02-15 10:40.`
   - `荷役が延びるので、MV EXAMPLE の出港予定を 2027-02-18 10:00 に変更してください。` (ETD only, reply in Japanese)
   - `The ETA of MV EXAMPLE moved to 2027-02-16 14:00`
   - `Where does MV EXAMPLE stand?` and `Which port calls need attention today?`
5. MCP (optional): in Atlassian Administration open the site's **Connected apps > portcall-desk** and choose **Enable tools** under "Expose tools to MCP-compatible apps". Then add the app's Forge MCP endpoint (`https://mcp.atlassian.com/forge/7b898428-a9f6-4083-89b9-ef4709a9d488`) as a custom connector in an MCP client and call the same five tools.

## Develop
    npm install
    npm test                 # unit tests, including a fake in-memory Jira
    forge login              # Atlassian email + API token (https://id.atlassian.com/manage-profile/security/api-tokens)
    forge register           # first time only; writes the app id into manifest.yml
    forge lint
    forge deploy
    forge install            # Jira, your site
    forge tunnel             # optional, live reload while developing

## Layout
    manifest.yml             modules, scopes
    src/schedule.js          task template + date helpers (pure)
    src/jira.js              Jira REST calls
    src/portcall.js          create / update ETA-ETD / record event / status / list
    src/actions.js           Rovo action handlers
    src/resolver.js          resolver for the Jira page
    src/frontend/index.jsx   UI Kit page
    resource/agent/prompts   agent instructions
