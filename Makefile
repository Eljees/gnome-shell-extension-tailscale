UUID = tailscale-manager@jaydoubleu.github.io
DIST_FILES = extension.js tailscaleClient.js pinnedNodes.js metadata.json stylesheet.css

.PHONY: zip install uninstall clean

zip: $(UUID).zip

$(UUID).zip: $(DIST_FILES)
	@rm -f $@
	zip $@ $(DIST_FILES)
	@echo "Built $@"

install: $(UUID).zip
	gnome-extensions install --force $<
	@echo "Installed. Restart GNOME Shell and enable with:"
	@echo "  gnome-extensions enable $(UUID)"

uninstall:
	gnome-extensions uninstall $(UUID)

clean:
	rm -f $(UUID).zip
