extends Node

func _enter_tree():
    var chinese := FontFile.new()
    if chinese.load_dynamic_font("res://zh.ttf") == OK:
        var base := ThemeDB.get_fallback_font()
        base.fallbacks = [chinese]
        ThemeDB.fallback_font = base
        ThemeDB.get_default_theme().default_font = base
