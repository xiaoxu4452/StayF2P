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
            var medium := FontVariation.new()
            medium.base_font = chinese
            medium.variation_opentype = {TextServerManager.get_primary_interface().name_to_tag("wght"): 550}
            game.font.fallbacks = [medium]
            game.heavy.fallbacks = [medium]
            game.queue_redraw()
            print("Web font ready")
    var state = str(game.screen) + "|" + str(game.entry.visible) + "|" + str(game.english)
    if state != last:
        last = state
        print("Web UI ",state)
        browser.gameState(state)
    if game.entry.visible and browser.typedValue != null:
        var value = browser.typedValue
        browser.typedValue = null
        game.entry.text = value
        game.entry.text_changed.emit(value)

func _input(event):
    if event is InputEventKey and event.pressed and event.keycode == KEY_SPACE:
        print("Dash key received")

