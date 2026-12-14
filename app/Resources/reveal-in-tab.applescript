-- Open a directory or reveal an item in an already-open Finder window.
-- 1. Prefer a tab already at the requested directory. Only select an item in reveal mode.
-- 2. Otherwise, if an unminimized Finder window is open, open a new tab inside it (when Accessibility allows
--    clicking File -> New Tab) or navigate that existing window directly, keeping everything in one window.
-- 3. Otherwise return "unmatched" so the host can open the first window.
on run argv
    set itemPath to item 1 of argv
    set allowAX to false
    if (count of argv) >= 2 and (item 2 of argv) is "1" then set allowAX to true
    set openFolder to false
    if (count of argv) >= 3 then set openFolder to (item 3 of argv is "folder")
    set itemToReveal to POSIX file itemPath as alias
    tell application "Finder"
        try
            if openFolder then
                set destinationFolder to itemToReveal
            else
                set destinationFolder to container of itemToReveal as alias
            end if
        on error
            return "unmatched"
        end try
        set matchId to missing value
        set matchCollapsed to false
        set fallbackMatchId to missing value
        set hostId to missing value
        repeat with candidate in (get Finder windows)
            set cid to missing value
            set isCollapsed to false
            try
                set cid to id of candidate
                set isCollapsed to collapsed of candidate
            end try
            if cid is not missing value then
                if hostId is missing value and not isCollapsed then
                    set hostId to cid
                end if
                try
                    if (target of candidate as alias) = destinationFolder then
                        if not isCollapsed then
                            set matchId to cid
                            set matchCollapsed to false
                            exit repeat
                        else if fallbackMatchId is missing value then
                            set fallbackMatchId to cid
                        end if
                    end if
                end try
            end if
        end repeat
        if matchId is missing value and fallbackMatchId is not missing value then
            set matchId to fallbackMatchId
            set matchCollapsed to true
        end if

        -- Exact folder already open: bring that tab/window to front and select the file directly.
        if matchId is not missing value then
            if matchCollapsed then
                try
                    set collapsed of Finder window id matchId to false
                end try
            end if
            set index of Finder window id matchId to 1
            activate
            try
                if (id of front Finder window) is matchId then
                    if not openFolder then set selection to {itemToReveal}
                    activate
                    return "reused"
                end if
            end try
        end if

        -- Different folder: prefer an existing unminimized Finder window over spawning a brand-new window.
        if hostId is missing value and openFolder and (count of Finder windows) > 0 then
            set hostId to id of first Finder window
            set collapsed of Finder window id hostId to false
        end if
        if hostId is missing value then return "unmatched"
        set previousTabs to id of every Finder window
        set index of Finder window id hostId to 1
        activate
    end tell

    -- Open a new tab inside the existing Finder window without sending global keystrokes.
    if allowAX then
        set invoked to false
        try
            tell application "System Events" to tell application process "Finder"
                set fileMenu to first menu of menu bar item 3 of menu bar 1
                repeat with entry in (get menu items of fileMenu)
                    try
                        if value of attribute "AXMenuItemCmdChar" of entry is "T" and value of attribute "AXMenuItemCmdModifiers" of entry is 0 then
                            click entry
                            set invoked to true
                            exit repeat
                        end if
                    end try
                end repeat
            end tell
        end try
        if invoked then
            repeat 30 times
                tell application "Finder"
                    try
                        set newTab to front Finder window
                        if (id of newTab) is not in previousTabs then
                            set target of newTab to destinationFolder
                            if not openFolder then set selection to {itemToReveal}
                            activate
                            return "tab"
                        end if
                    end try
                end tell
                delay 0.03
            end repeat
        end if
    end if

    -- Opening a folder must never overwrite the user's current tab.
    if openFolder then return "unavailable"

    -- Reveal still prefers an existing front window when New Tab is unavailable.
    tell application "Finder"
        try
            if exists Finder window id hostId then
                set index of Finder window id hostId to 1
                set target of Finder window id hostId to destinationFolder
                if not openFolder then set selection to {itemToReveal}
                activate
                return "reused"
            end if
        end try
    end tell
    return "unavailable"
end run
