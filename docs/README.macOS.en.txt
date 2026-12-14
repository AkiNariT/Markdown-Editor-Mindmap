Markdown-Editor-Mindmap 0.1.34 macOS public preview

Windows and Mac share the 0.1.34 release page.
https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/tag/v0.1.34

Requires macOS 13 Ventura or later. Check Apple menu → About This Mac and choose either format for your chip.
Apple Silicon    MD-macOS-arm64-0.1.34.dmg or MD-macOS-arm64-0.1.34.zip
Intel            MD-macOS-x64-0.1.34.dmg or MD-macOS-x64-0.1.34.zip
For a DMG, drag MD.app into Applications, eject the disk image, then launch from Applications.
For a ZIP, extract the complete MD.app and move it to Applications. Keep the app bundle intact.

This test build is ad-hoc signed, without Apple Developer ID signing or notarization.
macOS may block the first launch. After verifying the project source and SHA256, follow Apple's per-app approval guidance under System Settings > Privacy & Security. Do not disable system-wide security checks.
https://support.apple.com/en-us/102445

Native Mac menus in 0.1.34
File now includes Name or Rename…, SKILL template and Headings to map. View lets you toggle reading and editing (Shift+Command+E), choose Document, Source or Split view, and adjust zoom. Markdown-only commands are disabled while a map is active.
When editing a map, hold Command or Shift and click to select multiple nodes. Hold Option while dragging to suspend snapping.

Command+O opens, Command+N creates, Command+S saves, Shift+Command+S saves as, and Command+W closes a tab.
Command+F searches Markdown or map titles and notes, including folded branches. In Split view, it searches the active pane. Use Return or Shift+Return to move between results and Esc to close Find.
Command+Z undoes, Shift+Command+Z redoes, Command+, opens Settings, and Control+Tab switches documents.
Command+= zooms in, Command+Minus zooms out and Command+0 resets zoom to 100%. Control+wheel and trackpad pinch also work.
The red close button hides the workspace while retaining documents and drafts. Click MD in the Dock to return.
Command+Q or MD > Quit MD exits after asking about unsaved work.

Settings and drafts are stored in ~/Library/Application Support/MD. Save original documents explicitly.
Default apps
Open MD → Settings and choose Markdown (.md and .markdown) or mind maps (.mdmap). Confirm in MD before macOS processes the request. Follow any system prompt. Opening the app or its settings leaves your defaults unchanged.
If MD cannot verify the change, or you prefer to set it manually, select a file of that type in Finder, press Command+I, choose MD under Open with and click Change All.

While editing Markdown, paste screenshots with Command+V or drop PNG, JPEG, GIF or WebP files. Import up to 10 images at once, 20 MiB each and 50 MiB total. The first save copies referenced draft images into the adjacent .assets folder. Keep that folder with the document.
Use Headings to map on a saved document. Double-click a heading node to jump to its section, then click Return to source node to resume reading the map. Use the line number and preview to relink an ambiguous heading, then save the map.
MD 0.1.34 on Windows and Mac opens v1 through v7 maps. Heading locations require v7. Mac 0.1.31 and Windows 0.1.32 read up to v6.

Choose File → Export editable ZIP… to share a project. The ZIP can include edits in open linked documents, unsaved node drafts and referenced local images. Review missing files and external images before exporting. Files referenced only by ordinary hyperlinks are excluded.
Extract the entire ZIP, then open the top-level .mdmap or Markdown file with MD 0.1.34. When moving files manually, keep their relative folder structure. Windows drive paths do not resolve on Mac. Command+S saves the map and articles separately.
Manual update checks select only public packages for your platform and architecture. No automatic download, installation or restart.

Project: https://github.com/AkiNariT/Markdown-Editor-Mindmap
Mac guide: https://github.com/AkiNariT/Markdown-Editor-Mindmap/blob/v0.1.34/docs/MACOS.md
Developed primarily with AI tools. Source is MIT licensed; third-party notices are included.
