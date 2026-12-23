extends Node

var initialized := false
var last := ""
var browser = JavaScriptBridge.get_interface("window")

func _process(_delta):
    var game = get_tree().current_scene
    if game == null:
        return
    if not initialized:
        initialized = true
        var chinese := FontFile.new()
        if chinese.load_dynamic_font("res://zh.ttf") == OK:
            game.font.fallbacks = [chinese]
            game.heavy.fallbacks = [chinese]
            game.queue_redraw()
            print("Web font ready")
    var state = str(game.screen) + "|" + str(game.entry.visible) + "|" + str(game.english)
    if state != last:
        last = state
        print("Web UI ",state)
        browser.gameState(state)
