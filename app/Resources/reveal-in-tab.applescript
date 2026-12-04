-- Finder exposes each tab as a Finder window. Match its folder by alias, including inactive tabs.
on run argv
    set itemToReveal to POSIX file (item 1 of argv) as alias
    tell application "Finder"
        set parentFolder to container of itemToReveal as alias
        set sourceTab to missing value
        repeat with candidate in (get Finder windows)
            try
                if (target of candidate as alias) = parentFolder then
                    set sourceTab to id of candidate
                    exit repeat
                end if
            end try
        end repeat
        if sourceTab is missing value then return "unmatched"
        set previousTabs to id of every Finder window
        set index of Finder window id sourceTab to 1
        activate
    end tell
    tell application "Finder"
        if (id of front Finder window) is not sourceTab then return "unavailable"
    end tell
    -- Invoke Finder’s own New Tab command, addressed to Finder without sending global keystrokes.
    tell application "System Events" to tell application process "Finder"
        set fileMenu to first menu of menu bar item 3 of menu bar 1
        set invoked to false
        repeat with entry in (get menu items of fileMenu)
            try
                if value of attribute "AXMenuItemCmdChar" of entry is "T" and value of attribute "AXMenuItemCmdModifiers" of entry is 0 then
                    click entry
                    set invoked to true
                    exit repeat
                end if
            end try
        end repeat
        if not invoked then return "unavailable"
    end tell
    repeat 30 times
        tell application "Finder"
            set newTab to front Finder window
            if (id of newTab) is not in previousTabs then
                set target of newTab to parentFolder
                set selection to {itemToReveal}
                return "selected"
            end if
        end tell
        delay 0.03
    end repeat
    return "unavailable"
end run
